const { useState, useEffect } = React;

        // Firebase Scripts dynamic loading
        import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
        import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
        import { getFirestore, doc, setDoc, getDoc, collection, onSnapshot, updateDoc } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
        import * as Lucide from 'https://unpkg.com/lucide-react@0.469.0/dist/esm/lucide-react.js';

        // NOTE: Replace these with your actual Firebase config from Firebase Console
        const firebaseConfig = {
            apiKey: "YOUR_API_KEY",
            authDomain: "YOUR_PROJECT.firebaseapp.com",
            projectId: "YOUR_PROJECT_ID",
            storageBucket: "YOUR_PROJECT.appspot.com",
            messagingSenderId: "YOUR_ID",
            appId: "YOUR_APP_ID"
        };

        const app = initializeApp(firebaseConfig);
        const auth = getAuth(app);
        const db = getFirestore(app);
        const APP_ID = "ramadan-habits-prod";

        const App = () => {
            const [user, setUser] = useState(null);
            const [currentPage, setCurrentPage] = useState('home');
            const [selectedDay, setSelectedDay] = useState(1);
            const [points, setPoints] = useState(0);
            const [completedTasks, setCompletedTasks] = useState({});
            const [notification, setNotification] = useState(null);
            const [leaderboard, setLeaderboard] = useState([]);

            const DAILY_TASKS = [
                { id: 'quran', text: 'قراءة ورد من القرآن', points: 20 },
                { id: 'prayer', text: 'صلاة التراويح', points: 15 },
                { id: 'dhikr', text: 'الأذكار اليومية', points: 10 },
                { id: 'charity', text: 'صدقة أو مساعدة غير', points: 15 },
                { id: 'exercise', text: 'رياضة قبل الإفطار', points: 10 },
            ];

            useEffect(() => {
                const unsub = onAuthStateChanged(auth, async (u) => {
                    if (u) {
                        setUser(u);
                        loadUserData(u.uid);
                    } else {
                        await signInAnonymously(auth);
                    }
                });
                return () => unsub();
            }, []);

            useEffect(() => {
                if (!user) return;
                const q = collection(db, 'artifacts', APP_ID, 'public', 'data', 'leaderboard');
                return onSnapshot(q, (snapshot) => {
                    const data = snapshot.docs.map(d => d.data());
                    setLeaderboard(data.sort((a, b) => b.points - a.points).slice(0, 5));
                });
            }, [user]);

            const loadUserData = async (uid) => {
                const userRef = doc(db, 'artifacts', APP_ID, 'users', uid, 'profile', 'data');
                const snap = await getDoc(userRef);
                if (snap.exists()) {
                    setPoints(snap.data().points || 0);
                    setCompletedTasks(snap.data().tasks || {});
                } else {
                    await setDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'leaderboard', uid), {
                        uid, points: 0, lastUpdate: Date.now()
                    });
                }
            };

            const toggleTask = async (day, taskId, taskPoints) => {
                const key = `${day}-${taskId}`;
                const isDone = !!completedTasks[key];
                const newPoints = isDone ? Math.max(0, points - taskPoints) : points + taskPoints;
                const newTasks = { ...completedTasks, [key]: !isDone };

                setPoints(newPoints);
                setCompletedTasks(newTasks);

                // Update Firestore
                const userRef = doc(db, 'artifacts', APP_ID, 'users', user.uid, 'profile', 'data');
                await setDoc(userRef, { points: newPoints, tasks: newTasks }, { merge: true });

                const lbRef = doc(db, 'artifacts', APP_ID, 'public', 'data', 'leaderboard', user.uid);
                await updateDoc(lbRef, { points: newPoints, lastUpdate: Date.now() });

                if (!isDone) {
                    setNotification("أحسنت! تم تسجيل النقاط ✨");
                    setTimeout(() => setNotification(null), 3000);
                }
            };

            if (!user) return <div className="min-h-screen flex items-center justify-center text-amber-500">جاري التحميل...</div>;

            return (
                <div className="min-h-screen text-white p-4 max-w-md mx-auto relative pb-24">
                    {notification && (
                        <div className="fixed top-5 left-1/2 -translate-x-1/2 bg-amber-500 text-black px-6 py-2 rounded-full font-bold z-50 shadow-lg">
                            {notification}
                        </div>
                    )}

                    <header className="flex justify-between items-center mb-8 py-4">
                        <div className="flex items-center gap-2">
                            <Lucide.Moon className="text-amber-500" fill="currentColor" />
                            <h1 className="text-xl font-black">عاداتي</h1>
                        </div>
                        <div className="bg-white/10 px-4 py-1 rounded-full border border-white/10">
                            <span className="text-amber-400 font-bold">{points}</span>
                            <span className="text-[10px] mr-1">نقطة</span>
                        </div>
                    </header>

                    {currentPage === 'home' ? (
                        <div className="space-y-6">
                            <div className="bg-gradient-to-br from-indigo-600 to-blue-800 p-6 rounded-3xl shadow-xl">
                                <h2 className="text-2xl font-bold mb-2">رمضان كريم! 🌙</h2>
                                <p className="text-sm opacity-80 mb-4">ابدأ اليوم بتنفيذ مهامك واجمع النقاط للمنافسة.</p>
                                <button
                                    onClick={() => setCurrentPage('tasks')}
                                    className="bg-amber-500 text-black font-bold py-2 px-6 rounded-xl text-sm"
                                >
                                    عرض مهام اليوم
                                </button>
                            </div>

                            <section className="bg-white/5 p-6 rounded-3xl border border-white/5">
                                <h3 className="font-bold mb-4 flex items-center gap-2">
                                    <Lucide.Trophy className="text-amber-500" size={18} /> لوحة المتصدرين
                                </h3>
                                <div className="space-y-3">
                                    {leaderboard.map((p, i) => (
                                        <div key={p.uid} className={`flex justify-between p-2 rounded-lg ${p.uid === user.uid ? 'bg-amber-500/20' : ''}`}>
                                            <span className="text-sm opacity-70">{i+1}. مستخدم {p.uid.slice(-4)}</span>
                                            <span className="font-bold text-amber-400">{p.points}</span>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        </div>
                    ) : (
                        <div className="animate-in slide-in-from-left-5">
                            <button onClick={() => setCurrentPage('home')} className="mb-4 text-xs opacity-50 flex items-center gap-1">
                                <Lucide.ArrowLeft size={14} /> العودة
                            </button>
                            <h2 className="text-2xl font-bold mb-6 text-amber-500">اليوم {selectedDay}</h2>
                            <div className="space-y-3">
                                {DAILY_TASKS.map(t => {
                                    const done = !!completedTasks[`${selectedDay}-${t.id}`];
                                    return (
                                        <div
                                            key={t.id}
                                            onClick={() => toggleTask(selectedDay, t.id, t.points)}
                                            className={`p-4 rounded-2xl border transition-all cursor-pointer flex justify-between items-center ${done ? 'bg-green-500/20 border-green-500/50' : 'bg-white/5 border-white/10'}`}
                                        >
                                            <span className={done ? 'line-through opacity-50' : ''}>{t.text}</span>
                                            <span className="text-xs font-bold text-amber-400">+{t.points}</span>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-2 flex gap-8">
                        <button onClick={() => setCurrentPage('home')} className={`p-2 rounded-xl ${currentPage === 'home' ? 'text-amber-500 bg-white/5' : 'opacity-50'}`}><Lucide.Layout size={20}/></button>
                        <button onClick={() => setCurrentPage('tasks')} className={`p-2 rounded-xl ${currentPage === 'tasks' ? 'text-amber-500 bg-white/5' : 'opacity-50'}`}><Lucide.Calendar size={20}/></button>
                    </nav>
                </div>
            );
        };

        const root = ReactDOM.createRoot(document.getElementById('root'));
        root.render(<App />);