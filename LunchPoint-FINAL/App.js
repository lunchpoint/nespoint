import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
    LayoutDashboard,
    Package,
    UtensilsCrossed,
    ClipboardList,
    Bell,
    Plus,
    Minus,
    Trash2,
    X,
    Smartphone,
    Info,
    Camera,
    Check,
    Image as ImageIcon,
    Sparkles,
    BrainCircuit,
    Loader2,
    Eye,
    EyeOff,
    PlusCircle,
    Cloud,
    CloudLightning,
    AlertTriangle,
    History,
    ArrowUpRight,
    ArrowDownRight
} from 'lucide-react';

// Firebase Imports
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import {
    getFirestore,
    doc,
    setDoc,
    collection,
    onSnapshot,
    updateDoc,
    deleteDoc,
    addDoc,
    writeBatch,
    getDocs,
    increment,
    query,
    orderBy,
    limit
} from 'firebase/firestore';

// --- CONFIGURACIÓN FIREBASE ---
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'lunch-point-pro-v2';

// --- UTILIDAD DE COMPRESIÓN DE IMÁGENES ---
const compressImage = (file) => {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 600;
                const MAX_HEIGHT = 600;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', 0.6));
            };
        };
    });
};

// --- COMPONENTE OPTIMIZADO PARA INPUTS ---
const AutoSaveInput = ({ value, onSave, className, type = "text", placeholder, ...props }) => {
    const [localValue, setLocalValue] = useState(value);
    const [isDirty, setIsDirty] = useState(false);

    useEffect(() => {
        if (!isDirty) {
            setLocalValue(value);
        }
    }, [value, isDirty]);

    const handleBlur = () => {
        if (isDirty) {
            const finalValue = type === "number" ? parseFloat(localValue) || 0 : localValue;
            if (finalValue !== value) {
                onSave(finalValue);
            }
            setIsDirty(false);
        }
    };

    const handleChange = (e) => {
        setLocalValue(e.target.value);
        setIsDirty(true);
    };

    return (
        <input
            {...props}
            type={type}
            className={className}
            value={localValue}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={placeholder}
            onKeyDown={(e) => {
                if (e.key === 'Enter') {
                    e.target.blur();
                }
            }}
        />
    );
};

// --- DATOS INICIALES (SEMILLA) ---
const INITIAL_INGREDIENTS = [
    { id: "1", name: "Pechuga de Pollo", buyUnit: "kg", buyQuantity: 10, buyPrice: 220000, useUnit: "g", waste: 5, currentStock: 5000, minStock: 1000 },
    { id: "2", name: "Queso Cheddar", buyUnit: "un", buyQuantity: 50, buyPrice: 60000, useUnit: "un", waste: 0, currentStock: 48, minStock: 10 },
    { id: "3", name: "Tocineta Ahumada", buyUnit: "kg", buyQuantity: 5, buyPrice: 225000, useUnit: "g", waste: 15, currentStock: 1000, minStock: 500 },
    { id: "4", name: "Pan Brioche", buyUnit: "un", buyQuantity: 48, buyPrice: 72000, useUnit: "un", waste: 0, currentStock: 100, minStock: 20 },
    { id: "13", name: "Papas Prefritas", buyUnit: "kg", buyQuantity: 10, buyPrice: 88000, useUnit: "g", waste: 0, currentStock: 2500, minStock: 2000 }
];

const INITIAL_MENU_ITEMS = [
    {
        id: "1",
        name: "Hamburguesa Pollo Plancha",
        price: 28500,
        category: "Hamburguesas",
        description: "Deliciosa pechuga de pollo a la plancha, gratinada con queso cheddar fundido y trozos crujientes de tocineta.",
        recipe: [
            { ingredientId: "4", quantity: 1 },
            { ingredientId: "1", quantity: 150 },
            { ingredientId: "2", quantity: 2 },
            { ingredientId: "3", quantity: 40 }
        ]
    },
    {
        id: "2",
        name: "Burrito de Pollo",
        price: 24000,
        category: "Burritos",
        description: "Tortilla de harina rellena de trozos de pechuga de pollo, tocineta crujiente, queso cheddar fundido y vegetales frescos.",
        recipe: [
            { ingredientId: "1", quantity: 120 },
            { ingredientId: "2", quantity: 1 },
            { ingredientId: "3", quantity: 30 }
        ]
    },
    {
        id: "4",
        name: "Papas Lunch Point",
        price: 12000,
        category: "Acompañantes",
        description: "Nuestras papas clásicas, cortadas y fritas a la perfección, doradas por fuera y suaves por dentro.",
        recipe: [
            { ingredientId: "13", quantity: 250 }
        ]
    }
];

// --- CONSTANTES ---
const UNIT_DATA = {
    g: { label: "Gramos (g)", factor: 1 },
    kg: { label: "Kilogramos (kg)", factor: 1000 },
    ml: { label: "Mililitros (ml)", factor: 1 },
    lt: { label: "Litros (lt)", factor: 1000 },
    un: { label: "Unidades (un)", factor: 1 },
    lb: { label: "Libras (lb)", factor: 453.59 },
    oz: { label: "Onzas (oz)", factor: 28.35 },
    doc: { label: "Docena (doc)", factor: 12 },
    pack: { label: "Paquete (pack)", factor: 1 }
};

const navItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Resumen' },
    { id: 'inventory', icon: Package, label: 'Insumos' },
    { id: 'menu', icon: UtensilsCrossed, label: 'Carta' },
    { id: 'orders', icon: ClipboardList, label: 'Cocina' },
];

const formatCOP = (value) => {
    return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(value);
};

// --- GEMINI API HELPER ---
const callGeminiAPI = async (prompt, systemInstruction = "") => {
    const apiKey = ""; // API KEY is managed by the platform/user
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;

    const payload = {
        contents: [{ parts: [{ text: prompt }] }],
        systemInstruction: systemInstruction ? { parts: [{ text: systemInstruction }] } : undefined
    };

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error("API Error");
        const data = await response.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text || "Sin respuesta.";
    } catch (error) {
        return "Error de conexión IA.";
    }
};

// --- UI COMPONENTS ---
const BrandSymbol = ({ className = "", color = "#facd15", opacity = 1 }) => (
    <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg" style={{ opacity }}>
        <circle cx="50" cy="50" r="46" stroke={color} strokeWidth="1.5" />
        <circle cx="50" cy="50" r="32" stroke={color} strokeWidth="3" strokeDasharray="6 4" />
        <circle cx="50" cy="50" r="14" fill={color} />
    </svg>
);

const Card = ({ children, className = "" }) => (
    <div className={`bg-neutral-900/40 backdrop-blur-3xl border border-white/5 rounded-[2rem] p-4 md:p-6 shadow-2xl ${className}`}>
        {children}
    </div>
);

const Button = ({ children, onClick, variant = "primary", className = "", disabled = false }) => {
    const variants = {
        primary: "bg-[#facd15] text-black hover:bg-[#ffdb4d] shadow-[0_15px_30px_rgba(250,205,21,0.2)]",
        secondary: "bg-white/5 text-white hover:bg-white/10 border border-white/10",
        danger: "bg-red-600/20 text-red-500 hover:bg-red-600 hover:text-white border border-red-500/20",
        outline: "border-2 border-[#facd15]/40 text-[#facd15] hover:bg-[#facd15]/10",
        success: "bg-green-600 text-white hover:bg-green-500",
        ai: "bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white shadow-[0_0_20px_rgba(168,85,247,0.4)]"
    };
    return (
        <button disabled={disabled} onClick={onClick} className={`px-5 py-3 rounded-xl font-black transition-all active:scale-95 disabled:opacity-50 text-[10px] flex items-center gap-2 justify-center tracking-widest uppercase ${variants[variant]} ${className}`}>
            {children}
        </button>
    );
};

// --- MODAL DE AJUSTE DE STOCK ---
const StockAdjustmentModal = ({ ingredient, onClose, onSave }) => {
    const [type, setType] = useState('purchase'); // purchase, waste, adjustment
    const [quantity, setQuantity] = useState(0);
    const [newPrice, setNewPrice] = useState(ingredient.buyPrice); // Solo para purchases
    const [reason, setReason] = useState("");

    const handleSubmit = () => {
        if (quantity <= 0) return alert("La cantidad debe ser mayor a 0");
        if (type !== 'purchase' && !reason) return alert("Debes especificar un motivo");

        onSave({ type, quantity, newPrice: type === 'purchase' ? newPrice : null, reason });
    };

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <Card className="w-full max-w-md bg-neutral-900 border-[#facd15]/20">
                <h3 className="text-xl font-black text-white italic uppercase mb-1">Ajuste de Stock</h3>
                <p className="text-sm text-neutral-500 mb-6 font-bold">{ingredient.name}</p>

                <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2">
                        {['purchase', 'waste', 'adjustment'].map(t => (
                            <button
                                key={t}
                                onClick={() => setType(t)}
                                className={`p-3 rounded-xl text-[10px] font-black uppercase border ${type === t ? 'bg-[#facd15] text-black border-[#facd15]' : 'bg-white/5 text-neutral-400 border-transparent hover:bg-white/10'}`}
                            >
                                {t === 'purchase' ? 'Compra' : t === 'waste' ? 'Merma' : 'Ajuste'}
                            </button>
                        ))}
                    </div>

                    <div>
                        <label className="block text-[9px] uppercase font-black text-neutral-500 mb-1">Cantidad ({ingredient.useUnit})</label>
                        <input
                            autoFocus
                            type="number"
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white font-bold outline-none focus:border-[#facd15]"
                            value={quantity}
                            onChange={e => setQuantity(parseFloat(e.target.value) || 0)}
                        />
                    </div>

                    {type === 'purchase' && (
                        <div>
                            <label className="block text-[9px] uppercase font-black text-neutral-500 mb-1">Nuevo Precio de Compra ({formatCOP(ingredient.buyPrice)})</label>
                            <input
                                type="number"
                                className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white font-bold outline-none focus:border-[#facd15]"
                                value={newPrice}
                                onChange={e => setNewPrice(parseFloat(e.target.value) || 0)}
                            />
                        </div>
                    )}

                    {(type === 'waste' || type === 'adjustment') && (
                        <div>
                            <label className="block text-[9px] uppercase font-black text-neutral-500 mb-1">Motivo</label>
                            <input
                                type="text"
                                className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white font-bold outline-none focus:border-[#facd15]"
                                placeholder={type === 'waste' ? "Ej: Vencimiento, Caída..." : "Ej: Conteo mensual..."}
                                value={reason}
                                onChange={e => setReason(e.target.value)}
                            />
                        </div>
                    )}

                    <div className="flex gap-3 pt-4">
                        <Button variant="secondary" className="flex-1" onClick={onClose}>Cancelar</Button>
                        <Button className="flex-1" onClick={handleSubmit}>Guardar Movimiento</Button>
                    </div>
                </div>
            </Card>
        </div>
    );
};

// --- MAIN APP ---
export default function App() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('dashboard');
    const [selectedPlateForRecipe, setSelectedPlateForRecipe] = useState(null);
    const fileInputRef = useRef(null);
    const [uploadingForId, setUploadingForId] = useState(null);
    const [orderQuantities, setOrderQuantities] = useState({});
    const [aiTip, setAiTip] = useState("");
    const [isAiLoading, setIsAiLoading] = useState(false);
    const [generatingDescId, setGeneratingDescId] = useState(null);

    // Data State
    const [ingredients, setIngredients] = useState([]);
    const [menuItems, setMenuItems] = useState([]);
    const [orders, setOrders] = useState([]);
    const [salesHistory, setSalesHistory] = useState([]);

    // UI State
    const [showWaste, setShowWaste] = useState(false);
    const [customerMode, setCustomerMode] = useState(false);
    const [selectedOrderForBuzzer, setSelectedOrderForBuzzer] = useState(null);
    const [adjustingStockItem, setAdjustingStockItem] = useState(null); // Item being adjusted
    const [isSyncing, setIsSyncing] = useState(false);

    // HELPER PARA SINCRONIZACIÓN VISUAL
    const withSync = async (fn) => {
        setIsSyncing(true);
        try {
            await fn();
        } catch (e) {
            console.error("Error syncing:", e);
        } finally {
            setTimeout(() => setIsSyncing(false), 500);
        }
    };

    // AUTH
    useEffect(() => {
        const initAuth = async () => {
            try {
                if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
                    await signInWithCustomToken(auth, __initial_auth_token);
                } else {
                    await signInAnonymously(auth);
                }
            } catch (e) {
                console.error("Auth error", e);
            }
        };
        initAuth();
        const unsubscribe = onAuthStateChanged(auth, (u) => {
            setUser(u);
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    // DATA SYNC & SEED
    useEffect(() => {
        if (!user) return;
        const baseDataPath = ['artifacts', appId, 'users', user.uid];

        // Seed Data if empty
        const checkAndSeedData = async () => {
            try {
                const ingSnap = await getDocs(collection(db, ...baseDataPath, 'ingredients'));
                if (ingSnap.empty) {
                    console.log("Seeding initial data...");
                    const batch = writeBatch(db);
                    INITIAL_INGREDIENTS.forEach(ing => {
                        batch.set(doc(db, 'artifacts', appId, 'users', user.uid, 'ingredients', ing.id), ing);
                    });
                    INITIAL_MENU_ITEMS.forEach(item => {
                        batch.set(doc(db, 'artifacts', appId, 'users', user.uid, 'menuItems', item.id), item);
                    });
                    await batch.commit();
                }
            } catch (e) { console.error("Error seeding", e); }
        };
        checkAndSeedData();

        // Listeners
        const unsubIng = onSnapshot(collection(db, ...baseDataPath, 'ingredients'), (snap) => setIngredients(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
        const unsubMenu = onSnapshot(collection(db, ...baseDataPath, 'menuItems'), (snap) => setMenuItems(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
        const unsubOrders = onSnapshot(collection(db, ...baseDataPath, 'orders'), (snap) => setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
        const unsubSales = onSnapshot(collection(db, ...baseDataPath, 'salesHistory'), (snap) => setSalesHistory(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
        return () => { unsubIng(); unsubMenu(); unsubOrders(); unsubSales(); };
    }, [user]);

    // LOGICA COSTEO
    const getIngredientCostPerUseUnit = (ing) => {
        if (!ing || !ing.buyPrice) return 0;
        const buyUnitFactor = UNIT_DATA[ing.buyUnit]?.factor || 1;
        const useUnitFactor = UNIT_DATA[ing.useUnit]?.factor || 1;
        const baseCost = (ing.buyPrice / (ing.buyQuantity * buyUnitFactor));
        const yieldFactor = 1 - ((ing.waste || 0) / 100);
        const costAfterWaste = baseCost / (yieldFactor || 1);
        return costAfterWaste * useUnitFactor;
    };

    const calculatePlateCost = (recipe) => {
        if (!recipe) return 0;
        return recipe.reduce((total, item) => {
            const ing = ingredients.find(i => String(i.id) === String(item.ingredientId));
            return total + (getIngredientCostPerUseUnit(ing) * (item.quantity || 0));
        }, 0);
    };

    const metrics = useMemo(() => {
        const totalSales = salesHistory.reduce((acc, sale) => acc + (sale.price * (sale.quantity || 1)), 0);
        const totalCost = salesHistory.reduce((acc, sale) => {
            const item = menuItems.find(m => String(m.id) === String(sale.menuId));
            return acc + (item ? calculatePlateCost(item.recipe) * (sale.quantity || 1) : 0);
        }, 0);
        const inventoryValue = ingredients.reduce((acc, ing) => {
            const unitCost = getIngredientCostPerUseUnit(ing);
            return acc + (unitCost * (ing.currentStock || 0));
        }, 0);
        const foodCostPerc = totalSales > 0 ? (totalCost / totalSales) * 100 : 0;
        const netProfit = totalSales - totalCost;
        const profitMarginGlobal = totalSales > 0 ? (netProfit / totalSales) * 100 : 0;
        const topItems = menuItems.map(item => {
            const qty = salesHistory.filter(s => String(s.menuId) === String(item.id)).reduce((a, b) => a + (b.quantity || 1), 0);
            return { name: item.name, qty };
        }).sort((a, b) => b.qty - a.qty).slice(0, 5);
        return { totalSales, totalCost, inventoryValue, foodCostPerc, topItems, netProfit, profitMarginGlobal };
    }, [salesHistory, ingredients, menuItems]);

    // ACTIONS
    const saveIngredient = async (ingData) => {
        if (!user) return;
        await withSync(async () => {
            const colRef = collection(db, 'artifacts', appId, 'users', user.uid, 'ingredients');
            if (ingData.id) {
                await updateDoc(doc(colRef, ingData.id), ingData);
            } else {
                await addDoc(colRef, { ...ingData, currentStock: 0, minStock: 0, waste: 0 });
            }
        });
    };

    // CONTROL DE STOCK: MOVIEMIENTOS
    const handleStockAdjustment = async (data) => {
        if (!user || !adjustingStockItem) return;
        const { type, quantity, newPrice, reason } = data;

        await withSync(async () => {
            const batch = writeBatch(db);
            const ingRef = doc(db, 'artifacts', appId, 'users', user.uid, 'ingredients', adjustingStockItem.id);
            const movRef = doc(collection(db, 'artifacts', appId, 'users', user.uid, 'inventoryMovements'));

            let quantityChange = 0;
            let updateData = {};

            if (type === 'purchase') {
                quantityChange = quantity;
                updateData = {
                    currentStock: increment(quantity),
                    buyPrice: newPrice // Actualizamos precio de compra
                };
            } else if (type === 'waste') {
                quantityChange = -quantity;
                updateData = { currentStock: increment(-quantity) };
            } else if (type === 'adjustment') {
                quantityChange = quantity;
                updateData = { currentStock: increment(quantity) };
            }

            // 1. Update Ingredient
            batch.update(ingRef, updateData);

            // 2. Log Movement
            batch.set(movRef, {
                ingredientId: adjustingStockItem.id,
                ingredientName: adjustingStockItem.name,
                type,
                quantityChange,
                previousStock: adjustingStockItem.currentStock,
                newStock: adjustingStockItem.currentStock + quantityChange, // Approx
                costPerUnit: getIngredientCostPerUseUnit(adjustingStockItem),
                reason: reason || "",
                timestamp: Date.now()
            });

            await batch.commit();
        });
        setAdjustingStockItem(null);
    };

    const createIngredientFromMenu = async (name, item, currentRecipe) => {
        if (!user || !name) return;
        await withSync(async () => {
            const colRef = collection(db, 'artifacts', appId, 'users', user.uid, 'ingredients');
            const newIngRef = await addDoc(colRef, {
                name: name, buyUnit: 'kg', buyQuantity: 1, buyPrice: 0, useUnit: 'g', waste: 0, currentStock: 0, minStock: 0
            });
            const newRecipe = [...currentRecipe, { ingredientId: newIngRef.id, quantity: 0 }];
            const colRefMenu = collection(db, 'artifacts', appId, 'users', user.uid, 'menuItems');
            await updateDoc(doc(colRefMenu, item.id), { ...item, recipe: newRecipe });
        });
    }

    const deleteIngredient = async (id) => {
        if (!user) return;
        await withSync(async () => {
            await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'ingredients', id));
        });
    };

    const saveMenuItem = async (itemData) => {
        if (!user) return;
        await withSync(async () => {
            const colRef = collection(db, 'artifacts', appId, 'users', user.uid, 'menuItems');
            if (itemData.id && typeof itemData.id === 'string') {
                await updateDoc(doc(colRef, itemData.id), itemData);
            } else {
                await addDoc(colRef, { ...itemData, recipe: itemData.recipe || [], description: itemData.description || "" });
            }
        });
    };

    const addOrder = async (item) => {
        if (!user) return;
        const qty = orderQuantities[item.id] || 1;
        await withSync(async () => {
            const batch = writeBatch(db);

            const newOrderRef = doc(collection(db, 'artifacts', appId, 'users', user.uid, 'orders'));
            batch.set(newOrderRef, {
                name: item.name,
                menuId: item.id,
                status: 'pending',
                quantity: qty,
                recipe: item.recipe,
                timestamp: Date.now()
            });

            item.recipe.forEach(r => {
                const ingRef = doc(db, 'artifacts', appId, 'users', user.uid, 'ingredients', r.ingredientId);
                const deductionAmount = (r.quantity * qty) * -1;
                batch.update(ingRef, { currentStock: increment(deductionAmount) });
            });

            await batch.commit();
        });
        setOrderQuantities(prev => ({ ...prev, [item.id]: 1 }));
        setActiveTab('orders');
    };

    const deliverOrder = async (order) => {
        if (!user) return;
        await withSync(async () => {
            const batch = writeBatch(db);

            const historyRef = doc(collection(db, 'artifacts', appId, 'users', user.uid, 'salesHistory'));
            batch.set(historyRef, {
                menuId: order.menuId,
                name: order.name,
                price: menuItems.find(m => String(m.id) === String(order.menuId))?.price || 0,
                quantity: order.quantity,
                timestamp: Date.now()
            });

            const orderRef = doc(db, 'artifacts', appId, 'users', user.uid, 'orders', order.id);
            batch.delete(orderRef);

            await batch.commit();
        });
    };

    // AI & UTIL
    const handleGenerateAiTip = async () => {
        setIsAiLoading(true);
        const prompt = `Analiza: Ventas ${formatCOP(metrics.totalSales)}, Food Cost ${metrics.foodCostPerc.toFixed(1)}%, Utilidad ${formatCOP(metrics.netProfit)}. Proporciona 1 consejo táctico de rentabilidad para un restaurante. (Máximo 20 palabras)`;
        const tip = await callGeminiAPI(prompt, "Eres un analista experto.");
        setAiTip(tip);
        setIsAiLoading(false);
    };

    const generateMenuDescription = async (item) => {
        setGeneratingDescId(item.id);
        const prompt = `Crea una descripción corta (12 palabras) y apetitosa para: ${item.name}. Categoría: ${item.category}.`;
        const desc = await callGeminiAPI(prompt);
        await saveMenuItem({ ...item, description: desc.replace(/"/g, '') });
        setGeneratingDescId(null);
    };

    const triggerImageUpload = (id) => {
        setUploadingForId(id);
        if (fileInputRef.current) fileInputRef.current.click();
    };

    if (loading) return <div className="h-screen bg-black flex flex-col items-center justify-center text-[#facd15]"><Loader2 className="animate-spin mb-4" size={48} /><p className="font-black uppercase tracking-widest text-xs">Cargando Cloud Point...</p></div>;

    if (customerMode) {
        const activeOrder = orders.find(o => o.id === selectedOrderForBuzzer);
        const isReady = activeOrder?.status === 'ready';
        return (
            <div className={`fixed inset-0 flex flex-col items-center justify-center p-6 z-[100] transition-colors duration-500 ${isReady ? 'bg-[#facd15]' : 'bg-black text-white'}`}>
                <div className={`mb-10 ${isReady ? 'text-black animate-bounce' : 'text-[#facd15] animate-pulse'}`}>
                    <Smartphone size={100} strokeWidth={1} />
                </div>
                <h2 className="text-4xl font-black mb-4 text-center italic uppercase">{isReady ? "ORDEN LISTA" : "PREPARANDO..."}</h2>
                <div className="px-10 py-5 rounded-full text-4xl font-mono bg-white/10 backdrop-blur-xl border border-white/10 mb-10 text-white">
                    #{selectedOrderForBuzzer?.toString().slice(-4)}
                </div>
                <Button variant="secondary" onClick={() => setCustomerMode(false)}>Cerrar Buzzer</Button>
            </div>
        );
    }

    return (
        <div className="flex flex-col md:flex-row h-screen bg-[#050505] text-neutral-300 font-sans overflow-hidden">
            {/* MODAL */}
            {adjustingStockItem && (
                <StockAdjustmentModal
                    ingredient={adjustingStockItem}
                    onClose={() => setAdjustingStockItem(null)}
                    onSave={handleStockAdjustment}
                />
            )}

            <input type="file" ref={fileInputRef} className="hidden" onChange={async (e) => {
                const file = e.target.files[0];
                if (file && uploadingForId) {
                    setIsSyncing(true);
                    try {
                        const compressedBase64 = await compressImage(file);
                        const item = menuItems.find(m => m.id === uploadingForId);
                        if (item) {
                            const colRef = collection(db, 'artifacts', appId, 'users', user.uid, 'menuItems');
                            await updateDoc(doc(colRef, item.id), { ...item, image: compressedBase64 });
                        }
                    } catch (err) {
                        console.error(err);
                    } finally {
                        setUploadingForId(null);
                        setIsSyncing(false);
                    }
                }
            }} />

            {/* Sidebar */}
            <aside className="hidden md:flex flex-col w-72 border-r border-white/5 p-8 bg-black/40 backdrop-blur-2xl z-20">
                <div className="flex flex-col items-center gap-1 mb-12">
                    <BrandSymbol className="w-16 h-16 mb-2" />
                    <h1 className="text-2xl font-black text-white tracking-tighter italic">LUNCH POINT</h1>
                    <div className={`flex items-center gap-2 text-[10px] tracking-[0.2em] uppercase font-bold transition-colors duration-300 ${isSyncing ? 'text-blue-400' : 'text-[#facd15]'}`}>
                        {isSyncing ? (<> <CloudLightning size={12} className="animate-pulse" /> <span>Sincronizando...</span> </>) : (<> <Cloud size={12} /> <span>Cloud Synced</span> </>)}
                    </div>
                </div>
                <nav className="flex flex-col gap-2 flex-1">
                    {navItems.map(item => (
                        <button key={item.id} onClick={() => setActiveTab(item.id)} className={`flex items-center gap-4 px-6 py-4 rounded-2xl font-black text-[11px] uppercase tracking-widest transition-all ${activeTab === item.id ? 'bg-[#facd15] text-black shadow-lg scale-105' : 'text-neutral-500 hover:text-white hover:bg-white/5'}`}>
                            <item.icon size={18} /> {item.label}
                        </button>
                    ))}
                </nav>
                <div className="mt-auto pt-6 border-t border-white/5">
                    <div className="bg-white/5 p-4 rounded-2xl border border-white/10 text-center">
                        <p className="text-[9px] uppercase font-black text-neutral-500 mb-1">Caja Hoy</p>
                        <p className="text-xl font-black text-[#facd15] italic">{formatCOP(metrics.totalSales)}</p>
                    </div>
                </div>
            </aside>

            <main className="flex-1 overflow-y-auto p-4 md:p-10 pb-24 md:pb-10 relative z-10">
                {/* DASHBOARD */}
                {activeTab === 'dashboard' && (
                    <div className="space-y-8 animate-in fade-in duration-700">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div>
                                <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter">Panel de Control</h2>
                                <p className="text-neutral-500 text-xs font-bold uppercase tracking-widest">Sincronizado en tiempo real</p>
                            </div>
                            <Button variant="ai" onClick={handleGenerateAiTip} disabled={isAiLoading}>
                                {isAiLoading ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
                                Consejo IA
                            </Button>
                        </div>
                        {aiTip && (
                            <div className="bg-indigo-900/20 border border-indigo-500/30 p-6 rounded-3xl flex items-center gap-4 shadow-2xl">
                                <BrainCircuit className="text-indigo-400 shrink-0" size={32} />
                                <p className="text-indigo-100 italic text-lg">{aiTip}</p>
                                <button onClick={() => setAiTip("")} className="ml-auto text-white/30"><X size={18} /></button>
                            </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                            <Card className="border-l-4 border-l-[#facd15]">
                                <p className="text-[9px] uppercase font-black text-neutral-500 mb-2">Ventas Brutas</p>
                                <h3 className="text-xl font-black text-white italic">{formatCOP(metrics.totalSales)}</h3>
                            </Card>
                            <Card className="border-l-4 border-l-red-500/50">
                                <p className="text-[9px] uppercase font-black text-neutral-500 mb-2">Costo Insumos</p>
                                <h3 className="text-xl font-black text-white italic">{formatCOP(metrics.totalCost)}</h3>
                            </Card>
                            <Card className="bg-[#facd15] text-black border-none">
                                <p className="text-[9px] uppercase font-black text-black/50 mb-2">Utilidad Neta</p>
                                <h3 className="text-xl font-black italic">{formatCOP(metrics.netProfit)}</h3>
                            </Card>
                            <Card className="border-l-4 border-l-green-500/50">
                                <p className="text-[9px] uppercase font-black text-neutral-500 mb-2">Margen Global</p>
                                <h3 className="text-xl font-black text-white italic">{Math.round(metrics.profitMarginGlobal)}%</h3>
                            </Card>
                            <Card className="border-l-4 border-l-blue-500/50">
                                <p className="text-[9px] uppercase font-black text-neutral-500 mb-2">Valor Inventario</p>
                                <h3 className="text-xl font-black text-white italic">{formatCOP(metrics.inventoryValue)}</h3>
                            </Card>
                        </div>

                        {/* Dashboard Analytics */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <Card className="lg:col-span-2">
                                <h4 className="text-sm font-black uppercase text-white mb-6">Platos Más Vendidos</h4>
                                <div className="space-y-4">
                                    {metrics.topItems.map((item, i) => (
                                        <div key={i} className="flex items-center gap-4">
                                            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-[10px] font-black">{i + 1}</div>
                                            <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
                                                <div className="h-full bg-[#facd15]" style={{ width: `${(item.qty / (metrics.topItems[0]?.qty || 1)) * 100}%` }}></div>
                                            </div>
                                            <span className="text-xs font-black w-32 truncate uppercase">{item.name}</span>
                                            <span className="text-xs font-black text-[#facd15]">{item.qty} un</span>
                                        </div>
                                    ))}
                                </div>
                            </Card>
                            <Card className="flex flex-col items-center justify-center p-10 text-center">
                                <div className="relative w-32 h-32 mb-4">
                                    <svg className="w-full h-full -rotate-90">
                                        <circle cx="64" cy="64" r="56" fill="transparent" stroke="rgba(255,255,255,0.05)" strokeWidth="12" />
                                        <circle cx="64" cy="64" r="56" fill="transparent" stroke="#facd15" strokeWidth="12" strokeDasharray={`${metrics.foodCostPerc * 3.51} 351`} strokeLinecap="round" />
                                    </svg>
                                    <div className="absolute inset-0 flex items-center justify-center font-black text-white italic text-xl">
                                        {Math.round(metrics.foodCostPerc)}%
                                    </div>
                                </div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-neutral-500">Food Cost Actual</p>
                            </Card>
                        </div>
                    </div>
                )}

                {/* INVENTORY - CONTROL AVANZADO */}
                {activeTab === 'inventory' && (
                    <div className="space-y-8 animate-in fade-in duration-700">
                        <header className="flex justify-between items-end gap-4">
                            <div>
                                <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter">Insumos & Stock</h2>
                                <p className="text-neutral-500 text-xs font-bold uppercase tracking-widest">Kárdex y Control</p>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => setShowWaste(!showWaste)} className="p-3 bg-white/5 hover:bg-white/10 rounded-xl text-neutral-400 transition-colors">
                                    {showWaste ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                                <Button onClick={() => saveIngredient({ name: "Nuevo Insumo", buyUnit: "kg", buyQuantity: 1, buyPrice: 0, useUnit: "g", waste: 0, currentStock: 0, minStock: 0 })}>
                                    <Plus size={16} /> Agregar
                                </Button>
                            </div>
                        </header>
                        <Card className="p-0 overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-white/5 uppercase font-black text-neutral-500 tracking-widest border-b border-white/5">
                                    <tr>
                                        <th className="p-6">Nombre</th>
                                        <th className="p-6">Presentación</th>
                                        <th className="p-6">Precio Compra</th>
                                        {showWaste && <th className="p-6 text-center text-red-400">Merma %</th>}
                                        <th className="p-6 text-right">Stock</th>
                                        <th className="p-6 text-center">Acciones</th>
                                        <th className="p-6"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {ingredients.map(ing => {
                                        const isLowStock = (ing.currentStock || 0) <= (ing.minStock || 0);
                                        return (
                                            <tr key={ing.id} className="hover:bg-white/[0.02] transition-colors">
                                                <td className="p-6">
                                                    <div className="flex items-center gap-3">
                                                        {isLowStock && (
                                                            <div className="text-red-500 animate-pulse" title="Stock Bajo"><AlertTriangle size={16} /></div>
                                                        )}
                                                        <AutoSaveInput
                                                            className="bg-transparent border-none text-white font-black uppercase outline-none focus:text-[#facd15] w-full"
                                                            value={ing.name}
                                                            onSave={(val) => saveIngredient({ ...ing, name: val })}
                                                        />
                                                    </div>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <span className="text-[9px] text-neutral-600 uppercase font-bold">Min:</span>
                                                        <AutoSaveInput
                                                            type="number"
                                                            className="bg-transparent text-[9px] text-neutral-600 w-12 border-b border-neutral-800 focus:border-[#facd15]"
                                                            value={ing.minStock || 0}
                                                            onSave={(val) => saveIngredient({ ...ing, minStock: val })}
                                                        />
                                                    </div>
                                                </td>
                                                <td className="p-6">
                                                    <div className="flex items-center gap-2">
                                                        <AutoSaveInput
                                                            type="number"
                                                            className="w-16 bg-white/5 p-2 rounded-lg text-center"
                                                            value={ing.buyQuantity}
                                                            onSave={(val) => saveIngredient({ ...ing, buyQuantity: val })}
                                                        />
                                                        <select className="bg-neutral-800 p-1 text-[9px]" value={ing.buyUnit} onChange={(e) => saveIngredient({ ...ing, buyUnit: e.target.value })}>
                                                            {Object.keys(UNIT_DATA).map(u => <option key={u} value={u}>{u}</option>)}
                                                        </select>
                                                    </div>
                                                </td>
                                                <td className="p-6">
                                                    <div className="flex items-center gap-1 bg-white/5 p-2 rounded-lg w-32">
                                                        <span className="text-neutral-600">$</span>
                                                        <AutoSaveInput
                                                            type="number"
                                                            className="bg-transparent w-full"
                                                            value={ing.buyPrice}
                                                            onSave={(val) => saveIngredient({ ...ing, buyPrice: val })}
                                                        />
                                                    </div>
                                                </td>
                                                {showWaste && (
                                                    <td className="p-6">
                                                        <div className="flex items-center justify-center gap-1">
                                                            <AutoSaveInput
                                                                type="number"
                                                                className="w-12 bg-white/5 p-2 rounded-lg text-center text-red-400 font-bold"
                                                                value={ing.waste || 0}
                                                                onSave={(val) => saveIngredient({ ...ing, waste: val })}
                                                            />
                                                            <span className="text-neutral-600">%</span>
                                                        </div>
                                                    </td>
                                                )}
                                                <td className="p-6 text-right font-black">
                                                    <div className={`text-lg ${isLowStock ? 'text-red-500' : 'text-[#facd15]'}`}>
                                                        {parseFloat(ing.currentStock).toFixed(1)} <span className="text-[9px] text-neutral-500 uppercase">{ing.useUnit}</span>
                                                    </div>
                                                </td>
                                                <td className="p-6 text-center">
                                                    <Button variant="secondary" className="scale-90" onClick={() => setAdjustingStockItem(ing)}>
                                                        Ajustar / Comprar
                                                    </Button>
                                                </td>
                                                <td className="p-6">
                                                    <button onClick={() => deleteIngredient(ing.id)} className="text-neutral-700 hover:text-red-500"><Trash2 size={16} /></button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </Card>
                    </div>
                )}

                {/* MENU */}
                {activeTab === 'menu' && (
                    <div className="space-y-8 animate-in fade-in duration-700">
                        <header className="flex justify-between items-end gap-4">
                            <div>
                                <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter">La Carta</h2>
                                <p className="text-neutral-500 text-xs font-bold uppercase tracking-widest">Catálogo de Productos</p>
                            </div>
                            <Button onClick={() => saveMenuItem({ name: "Nuevo Plato", price: 0, category: "Especiales", recipe: [] })}>
                                <Plus size={16} /> Nuevo Plato
                            </Button>
                        </header>
                        <div className="grid grid-cols-1 gap-8">
                            {menuItems.map(item => {
                                const cost = calculatePlateCost(item.recipe);
                                const isSelected = selectedPlateForRecipe === item.id;
                                const profitPerItem = item.price - cost;
                                const marginPerc = item.price > 0 ? (profitPerItem / item.price) * 100 : 0;

                                return (
                                    <Card key={item.id} className={`p-0 overflow-hidden border-2 transition-all ${isSelected ? 'border-[#facd15]' : 'border-white/5'}`}>
                                        <div className="flex flex-col lg:flex-row">
                                            <div className="lg:w-80 h-64 lg:h-auto bg-black relative group">
                                                {item.image ? <img src={item.image} className="w-full h-full object-cover" /> : <div className="w-full h-full flex flex-col items-center justify-center text-neutral-800"><ImageIcon size={48} /></div>}
                                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                    <button onClick={() => triggerImageUpload(item.id)} className="bg-[#facd15] text-black p-4 rounded-full shadow-xl"><Camera size={20} /></button>
                                                </div>
                                                <div className="absolute bottom-4 left-4 right-4">
                                                    <AutoSaveInput
                                                        className="bg-[#facd15] text-black text-[9px] font-black uppercase px-2 py-1 rounded-md mb-2 outline-none w-fit block"
                                                        value={item.category}
                                                        onSave={(val) => saveMenuItem({ ...item, category: val })}
                                                    />
                                                    <AutoSaveInput
                                                        className="bg-transparent text-white text-2xl font-black uppercase italic outline-none w-full tracking-tighter"
                                                        value={item.name}
                                                        onSave={(val) => saveMenuItem({ ...item, name: val })}
                                                    />
                                                </div>
                                            </div>
                                            <div className="flex-1 p-8 flex flex-col justify-between">
                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                                                    <div className="p-4 bg-white/5 rounded-2xl text-center">
                                                        <p className="text-[9px] font-black text-neutral-500 uppercase mb-1">Costo Unit</p>
                                                        <p className="text-lg font-black italic">{formatCOP(cost)}</p>
                                                    </div>
                                                    <div className="p-4 bg-[#facd15]/10 border border-[#facd15]/20 rounded-2xl text-center">
                                                        <p className="text-[9px] font-black text-[#facd15] uppercase mb-1">P. Venta</p>
                                                        <AutoSaveInput
                                                            type="number"
                                                            className="bg-transparent w-full text-center font-black text-lg"
                                                            value={item.price}
                                                            onSave={(val) => saveMenuItem({ ...item, price: val })}
                                                        />
                                                    </div>
                                                    <div className="p-4 bg-white/5 rounded-2xl text-center">
                                                        <p className="text-[9px] font-black text-neutral-500 uppercase mb-1">Utilidad</p>
                                                        <p className={`text-lg font-black italic ${profitPerItem > 0 ? 'text-green-400' : 'text-red-500'}`}>{formatCOP(profitPerItem)}</p>
                                                    </div>
                                                    <div className="p-4 bg-white/5 rounded-2xl text-center">
                                                        <p className="text-[9px] font-black text-neutral-500 uppercase mb-1">Margen %</p>
                                                        <p className="text-lg font-black text-[#facd15] italic">{Math.round(marginPerc)}%</p>
                                                    </div>
                                                </div>
                                                <div className="flex flex-col gap-4">
                                                    <div className="bg-white/[0.02] p-4 rounded-2xl flex gap-4 relative">
                                                        <AutoSaveInput
                                                            className="bg-transparent text-sm italic w-full outline-none h-12 resize-none"
                                                            placeholder="Descripción..."
                                                            value={item.description}
                                                            onSave={(val) => saveMenuItem({ ...item, description: val })}
                                                        />
                                                        <button onClick={() => generateMenuDescription(item)} disabled={generatingDescId === item.id} className="absolute bottom-2 right-2 p-2 bg-indigo-500 text-white rounded-lg hover:scale-110 transition-transform">
                                                            {generatingDescId === item.id ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                                                        </button>
                                                    </div>
                                                    <div className="flex flex-col sm:flex-row gap-4">
                                                        <div className="flex items-center bg-white/5 rounded-2xl px-4 py-2">
                                                            <button onClick={() => setOrderQuantities(prev => ({ ...prev, [item.id]: Math.max(1, (prev[item.id] || 1) - 1) }))}><Minus size={14} /></button>
                                                            <span className="w-10 text-center font-black text-[#facd15] text-lg">{orderQuantities[item.id] || 1}</span>
                                                            <button onClick={() => setOrderQuantities(prev => ({ ...prev, [item.id]: (prev[item.id] || 1) + 1 }))}><Plus size={14} /></button>
                                                        </div>
                                                        <Button className="flex-1 italic" onClick={() => addOrder(item)}>Vender ({orderQuantities[item.id] || 1})</Button>
                                                        <Button variant="outline" onClick={() => setSelectedPlateForRecipe(isSelected ? null : item.id)}>Ingeniería</Button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        {isSelected && (
                                            <div className="p-8 bg-black/40 border-t border-white/5 space-y-2">
                                                <div className="flex items-center gap-4 mb-4">
                                                    <div className="flex-1 relative">
                                                        <select className="w-full bg-neutral-800 text-[10px] font-black uppercase p-3 rounded-xl outline-none" onChange={(e) => {
                                                            if (e.target.value === "0") return;
                                                            const ingId = e.target.value;
                                                            if (!item.recipe.find(r => String(r.ingredientId) === String(ingId))) {
                                                                saveMenuItem({ ...item, recipe: [...item.recipe, { ingredientId: ingId, quantity: 0 }] });
                                                            }
                                                        }}>
                                                            <option value="0">Vincular Existente...</option>
                                                            {ingredients.map(ing => <option key={ing.id} value={ing.id}>{ing.name}</option>)}
                                                        </select>
                                                    </div>
                                                    <button onClick={() => {
                                                        const name = prompt("Nombre del nuevo insumo:");
                                                        createIngredientFromMenu(name, item, item.recipe);
                                                    }} className="bg-[#facd15] text-black px-4 py-3 rounded-xl font-black text-[10px] uppercase flex items-center gap-2"><PlusCircle size={14} /> Nuevo Insumo</button>
                                                </div>
                                                {item.recipe.map(r => {
                                                    const ing = ingredients.find(i => String(i.id) === String(r.ingredientId));
                                                    return (
                                                        <div key={r.ingredientId} className="flex items-center gap-4 bg-white/[0.01] p-4 rounded-2xl border border-white/5">
                                                            <span className="flex-1 font-black text-xs text-neutral-400">{ing?.name}</span>
                                                            <div className="flex items-center gap-2 bg-black px-4 py-2 rounded-xl">
                                                                <AutoSaveInput
                                                                    type="number"
                                                                    className="w-16 bg-transparent text-center font-black text-[#facd15]"
                                                                    value={r.quantity}
                                                                    onSave={(val) => {
                                                                        const newRecipe = item.recipe.map(ri => ri.ingredientId === r.ingredientId ? { ...ri, quantity: val } : ri);
                                                                        saveMenuItem({ ...item, recipe: newRecipe });
                                                                    }}
                                                                />
                                                                <span className="text-[10px] font-black text-neutral-600">{ing?.useUnit}</span>
                                                            </div>
                                                            <button onClick={() => saveMenuItem({ ...item, recipe: item.recipe.filter(ri => ri.ingredientId !== r.ingredientId) })} className="text-neutral-800 hover:text-red-500"><Trash2 size={14} /></button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </Card>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ORDERS */}
                {activeTab === 'orders' && (
                    <div className="space-y-8 animate-in fade-in duration-700">
                        <header><h2 className="text-4xl font-black text-white italic uppercase tracking-tighter">Monitor Cocina</h2></header>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {orders.length === 0 ? (
                                <div className="col-span-full h-80 flex flex-col items-center justify-center border-4 border-dashed border-white/5 rounded-[3rem] text-neutral-800"><Bell size={64} /><p className="font-black mt-4">Sin Comandas</p></div>
                            ) : (
                                orders.map(order => (
                                    <Card key={order.id} className={`p-8 border-2 ${order.status === 'ready' ? 'border-green-500/50' : 'border-[#facd15]/50'}`}>
                                        <div className="flex justify-between items-center mb-6">
                                            <span className="text-[9px] font-black text-neutral-600">ID: {order.id.toString().slice(-4)}</span>
                                            <span className={`text-[8px] font-black px-3 py-1 rounded-full ${order.status === 'ready' ? 'bg-green-500 text-black' : 'bg-[#facd15] text-black'}`}>{order.status === 'ready' ? 'LISTO' : 'COCINANDO'}</span>
                                        </div>
                                        <div className="mb-6"><h3 className="text-2xl font-black text-white italic">{order.quantity} x {order.name}</h3></div>
                                        {order.status === 'ready' ? (
                                            <div className="grid grid-cols-2 gap-3">
                                                <Button variant="outline" onClick={() => { setSelectedOrderForBuzzer(order.id); setCustomerMode(true); }}>Buzzer</Button>
                                                <Button variant="success" onClick={() => deliverOrder(order)}>Entregar</Button>
                                            </div>
                                        ) : (
                                            <Button className="w-full" onClick={() => updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'orders', order.id), { status: 'ready' })}>Listo para Entrega</Button>
                                        )}
                                    </Card>
                                ))
                            )}
                        </div>
                    </div>
                )}
            </main>

            {/* Navegación Móvil */}
            <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-black/80 backdrop-blur-3xl border-t border-white/5 flex justify-around p-4 z-50">
                {navItems.map(item => (
                    <button key={item.id} onClick={() => setActiveTab(item.id)} className={`flex flex-col items-center gap-1 ${activeTab === item.id ? 'text-[#facd15]' : 'text-neutral-600'}`}>
                        <item.icon size={20} />
                        <span className="text-[8px] font-black uppercase">{item.label}</span>
                    </button>
                ))}
            </nav>
        </div>
    );
}
