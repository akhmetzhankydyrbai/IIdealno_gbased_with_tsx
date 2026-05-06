import React, { useState, useRef, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import { Send, Bot, User, Sparkles, Trash2, Loader2, Smartphone, ArrowRight, CheckCircle2, Zap, Shield, Globe, Menu, X, LogIn, UserPlus, Settings, LogOut, Key, Coffee, Image, Paperclip, CreditCard, Heart } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { GoogleGenAI } from "@google/genai";
import { cn } from './lib/utils';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  sendPasswordResetEmail, 
  onAuthStateChanged, 
  signOut,
  signInWithPopup,
  User as FirebaseUser
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  serverTimestamp, 
  deleteDoc, 
  doc, 
  getDocs, 
  setDoc,
  getDoc,
  Timestamp,
  writeBatch
} from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';
import { Sun, Moon, Monitor } from 'lucide-react';

// --- Error Boundary ---
interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorInfo: string | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorInfo: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, errorInfo: error.message || String(error) };
  }

  componentDidCatch(error: any, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#111] border border-red-500/20 rounded-3xl p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto mb-6">
              <X className="w-8 h-8 text-red-500" />
            </div>
            <h2 className="text-2xl font-bold mb-4">Что-то пошло не так</h2>
            <p className="text-gray-400 text-sm mb-6">
              Произошла ошибка в приложении. Пожалуйста, перезагрузите страницу.
            </p>
            <pre className="text-[10px] bg-black/50 p-4 rounded-xl text-left overflow-auto max-h-32 text-red-400 mb-6">
              {this.state.errorInfo}
            </pre>
            <button 
              onClick={() => window.location.reload()}
              className="w-full py-3 bg-white text-black rounded-xl font-bold hover:bg-gray-200 transition-all"
            >
              Перезагрузить
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// --- Types ---
interface Message {
  id?: string;
  chatId: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  uid?: string;
  image?: {
    data: string;
    mimeType: string;
  };
}

interface Chat {
  id: string;
  title: string;
  timestamp: number;
  uid: string;
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- Main App Component ---
function AppContent() {
  const [isAppLaunched, setIsAppLaunched] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  
  const handleLogout = async () => {
    await signOut(auth);
    setIsAppLaunched(false);
    setShowSettings(false);
  };

  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>(() => {
    const saved = localStorage.getItem('theme');
    return (saved as 'light' | 'dark' | 'system') || 'system';
  });

  const [language, setLanguage] = useState<'ru' | 'kk'>(() => {
    const saved = localStorage.getItem('language');
    return (saved as 'ru' | 'kk') || 'kk';
  });

  const translations = {
    ru: {
      appName: "ИИдеально",
      launchApp: "Запустить ИИ",
      toChat: "К чату",
      features: "Возможности",
      about: "О нас",
      startFree: "Начать бесплатно",
      supportAuthor: "Поддержать автора",
      settings: "Настройки",
      theme: "Внешний вид",
      language: "Язык",
      light: "Светлая",
      dark: "Темная",
      system: "Система",
      logout: "Выйти",
      history: "История",
      newChat: "Новый чат",
      untitled: "Без названия",
      deleteChat: "Удалить чат",
      renameChat: "Переименовать",
      confirmDelete: "Очистить чат?",
      confirmDeleteDesc: "Это действие нельзя отменить. Вся история сообщений будет удалена.",
      cancel: "Отмена",
      delete: "Удалить",
      placeholder: "Спросите о чем угодно...",
      typing: "ИИдеально печатает...",
      copyCard: "Номер скопирован в буфер обмена",
      googleAuth: "Продолжить с Google",
      authTitle: "Добро пожаловать в ИИдеально",
      authDesc: "Войдите, чтобы сохранять историю чатов в облаке",
      guestMode: "Продолжить без регистрации (бесплатно)",
      error: "Ошибка",
      optimized: "Оптимизировано для мобильных устройств",
      heroTag: "Новое поколение ИИ",
      heroTitlePrefix: "Создавайте",
      heroTitleHighlight: "идеальные решения",
      heroTitleSuffix: "за секунды",
      heroDesc: "ИИдеально — это универсальный цифровой разум, разработанный для тех, кто не согласен на компромиссы. Наша система глубокого анализа позволяет решать задачи любой сложности: от написания элегантного кода до создания стратегий развития бизнеса.",
      check1: "Анализ контекста",
      check2: "Генерация кода",
      check3: "Построение стратегий",
      check4: "Визуальное мышление",
      featTitle: "Почему выбирают нас?",
      featSubtitle: "Мы объединили лучшие технологии в одном простом интерфейсе.",
      feat1Title: "Умнее и мощнее",
      feat1Desc: "Наш ИИ более обучен к текстовым данным, что делает его ответы точнее и глубже.",
      feat2Title: "Без лимитов",
      feat2Desc: "Общайтесь столько, сколько нужно. Никаких ограничений на количество сообщений.",
      feat3Title: "Мультиязычность",
      feat3Desc: "ИИдеально понимает более 50 языков и помогает с переводами любой сложности.",
      aboutProj: "О проекте",
      aboutTitle: "Кто стоит за ИИдеально?",
      aboutDesc: "Этот ИИ агент был полностью написан и настроен мной. Я стремился создать инструмент, который будет не просто отвечать на вопросы, а станет настоящим интеллектуальным партнером для каждого пользователя.",
      supportText: "Если вам нравится сервис и вы хотите угостить меня чашечкой кофе для продолжения разработки!",
      thanks: "Спасибо за вашу поддержку!",
      footerDesc: "Все права защищены.",
      login: "Войти",
      account: "Аккаунт",
      accountSettings: "Настройки аккаунта",
      cloudSync: "Облачная синхронизация",
      localStorage: "Локальное хранилище",
      guest: "Гость",
      welcome: "Привет! Я ИИдеально.",
      chatIntro: "ИИдеально создано для облегчения жизни без ограничений. Спросите меня о чем угодно!",
      toMain: "На главную",
      attachPhoto: "Прикрепить фото",
      importChat: "Импортировать чат",
      downloadChat: "Скачать чат",
      suggestions: [
        "Напиши план тренировок",
        "Придумай идею для стартапа",
        "Объясни квантовую физику",
        "Напиши код на Python"
      ]
    },
    kk: {
      appName: "ИИдеалды",
      launchApp: "ИИ-ді іске қосу",
      toChat: "Чатқа өту",
      features: "Мүмкіндіктер",
      about: "Біз туралы",
      startFree: "Тегін бастау",
      supportAuthor: "Авторды қолдау",
      settings: "Параметрлер",
      theme: "Сыртқы түрі",
      language: "Тіл",
      light: "Жарық",
      dark: "Қараңғы",
      system: "Жүйе",
      logout: "Шығу",
      history: "Тарих",
      newChat: "Жаңа чат",
      untitled: "Атаусыз",
      deleteChat: "Чатты жою",
      renameChat: "Атын өзгерту",
      confirmDelete: "Чатты тазалау керек пе?",
      confirmDeleteDesc: "Бұл әрекетті қайтару мүмкін емес. Барлық хабарламалар тарихы жойылады.",
      cancel: "Бас тарту",
      delete: "Жою",
      placeholder: "Кез келген нәрсені сұраңыз...",
      typing: "ИИдеалды жазуда...",
      copyCard: "Нөмір алмасу буферіне көшірілді",
      googleAuth: "Google арқылы жалғастыру",
      authTitle: "ИИдеалды-ға қош келдіңіз",
      authDesc: "Чат тарихын бұлтта сақтау үшін жүйеге кіріңіз",
      guestMode: "Тіркелусіз жалғастыру (тегін)",
      error: "Қате",
      optimized: "Мобильді құрылғылар үшін оңтайландырылған",
      heroTag: "ИИ-дің жаңа буыны",
      heroTitlePrefix: "Секунд ішінде",
      heroTitleHighlight: "мінсіз шешімдер",
      heroTitleSuffix: "жасаңыз",
      heroDesc: "ИИдеалды — бұл ымыраға көнбейтіндерге арналған әмбебап цифрлық интеллект. Біздің терең талдау жүйеміз кез келген күрделіліктегі мәселелерді шешуге мүмкіндік береді: талғампаз код жазудан бастап бизнесті дамыту стратегияларын жасауға дейін.",
      check1: "Контекстті талдау",
      check2: "Кодты генерациялау",
      check3: "Стратегияларды құру",
      check4: "Визуалды ойлау",
      featTitle: "Неліктен бізді таңдайды?",
      featSubtitle: "Біз ең жақсы технологияларды бір қарапайым интерфейсте біріктірдік.",
      feat1Title: "Ақылдырақ және қуаттырақ",
      feat1Desc: "Біздің ИИ мәтіндік деректерге көбірек үйретілген, бұл оның жауаптарын дәлірек және тереңірек етеді.",
      feat2Title: "Шектеусіз",
      feat2Desc: "Қажет болғанша сөйлесіңіз. Хабарламалар санына ешқандай шектеулер жоқ.",
      feat3Title: "Көптілділік",
      feat3Desc: "ИИдеалды 50-ден астам тілді түсінеді және кез келген күрделіліктегі аудармаларға көмектеседі.",
      aboutProj: "Жоба туралы",
      aboutTitle: "ИИдеалды-ның артында кім тұр?",
      aboutDesc: "Бұл ИИ агенті толығымен өзім жазып, бапталған. Мен жай ғана сұрақтарға жауап беретін емес, әрбір пайдаланушы үшін нағыз интеллектуалды серіктес болатын құрал жасауға тырыстым.",
      supportText: "Егер сізге қызмет ұнаса және әрі қарай дамыту үшін мені бір шыны кофемен сыйлағыңыз келсе!",
      thanks: "Қолдауыңызға рахмет!",
      footerDesc: "Барлық құқықтар қорғалған.",
      login: "Кіру",
      account: "Аккаунт",
      accountSettings: "Аккаунт параметрлері",
      cloudSync: "Бұлтты синхрондау",
      localStorage: "Жергілікті қойма",
      guest: "Қонақ",
      welcome: "Сәлем! Мен ИИдеалды-мын.",
      chatIntro: "ИИдеалды шектеусіз өмірді жеңілдету үшін жасалған. Менен кез келген нәрсені сұраңыз!",
      toMain: "Басты бетке",
      attachPhoto: "Фотосуретті бекіту",
      importChat: "Чатты импорттау",
      downloadChat: "Чатты жүктеп алу",
      suggestions: [
        "Жаттығу жоспарын жаз",
        "Стартап идеясын ойлап тап",
        "Кванттық физиканы түсіндір",
        "Python тілінде код жаз"
      ]
    }
  };

  const t = translations[language];

  const [messages, setMessages] = useState<Message[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachedImage, setAttachedImage] = useState<{ data: string, mimeType: string } | null>(null);
  const [isEditingTitle, setIsEditingTitle] = useState<string | null>(null);
  const [editTitleValue, setEditTitleValue] = useState('');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Theme Application
  useEffect(() => {
    const root = window.document.documentElement;
    const applyTheme = (t: 'light' | 'dark' | 'system') => {
      root.classList.remove('light', 'dark');
      if (t === 'system') {
        const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        root.classList.add(systemTheme);
      } else {
        root.classList.add(t);
      }
      localStorage.setItem('theme', t);
    };

    applyTheme(theme);

    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyTheme('system');
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }
  }, [theme]);

  // Auth State Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setIsAuthReady(true);
      if (user) {
        // Load user settings from Firestore
        const userDocRef = doc(db, 'users', user.uid);
        getDoc(userDocRef).then((docSnap) => {
          if (!docSnap.exists()) {
            // Initialize user doc
            setDoc(userDocRef, {
              uid: user.uid,
              email: user.email,
              role: 'user'
            });
          }
        });
      }
    });
    return () => unsubscribe();
  }, []);

  // Chats Listener
  useEffect(() => {
    if (!currentUser || !isAuthReady) {
      setChats([]);
      return;
    }

    const q = query(
      collection(db, 'chats'),
      where('uid', '==', currentUser.uid)
      // Sorting removed to avoid composite index requirement
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const chatList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Chat));
      // Sort manually in client
      chatList.sort((a, b) => b.timestamp - a.timestamp);
      setChats(chatList);
    }, (err) => {
      console.error("Chats listener error:", err);
    });

    return () => unsubscribe();
  }, [currentUser, isAuthReady]);

  // Message Listener
  useEffect(() => {
    if (!isAuthReady) return;

    if (currentUser) {
      if (!currentChatId) {
        setMessages([]);
        return;
      }

      const q = query(
        collection(db, 'messages'),
        where('uid', '==', currentUser.uid),
        where('chatId', '==', currentChatId)
        // Sorting removed to avoid composite index requirement
      );

      const unsubscribe = onSnapshot(q, (snapshot) => {
        let msgs = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Message));
        
        // Sort manually in client
        msgs.sort((a, b) => a.timestamp - b.timestamp);

        setMessages(msgs);
      }, (err) => {
        handleFirestoreError(err, OperationType.LIST, 'messages');
      });

      return () => unsubscribe();
    } else {
      // Local storage for guests
      const saved = localStorage.getItem('chat_history');
      let msgs = saved ? JSON.parse(saved) : [];
      setMessages(msgs);
    }
  }, [currentUser, isAuthReady, currentChatId]);

  // Save local messages for guests
  useEffect(() => {
    if (!currentUser && isAuthReady) {
      localStorage.setItem('chat_history', JSON.stringify(messages));
    }
  }, [messages, currentUser, isAuthReady]);

  // Save autoDelete setting and language
  useEffect(() => {
    localStorage.setItem('language', language);
  }, [language]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const downloadChat = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(messages, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `chat_history_${new Date().toISOString().slice(0,10)}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (Array.isArray(json)) {
          if (currentUser) {
            // Import to Firestore as a new chat
            const chatTitle = `Импорт ${new Date().toLocaleDateString()}`;
            const chatDoc = await addDoc(collection(db, 'chats'), {
              uid: currentUser.uid,
              title: chatTitle,
              timestamp: Date.now()
            });
            const chatId = chatDoc.id;

            const batch = writeBatch(db);
            json.forEach((msg: any) => {
              const newDoc = doc(collection(db, 'messages'));
              batch.set(newDoc, {
                role: msg.role || 'user',
                content: msg.content || '',
                chatId: chatId,
                uid: currentUser.uid,
                timestamp: msg.timestamp || Date.now(),
                image: msg.image || null
              });
            });
            await batch.commit();
            setCurrentChatId(chatId);
          } else {
            setMessages(json);
          }
        }
      } catch (err) {
        setError("Ошибка при импорте чата.");
      }
    };
    reader.readAsText(file);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError("Файл слишком большой. Максимум 5МБ.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = (event.target?.result as string).split(',')[1];
      setAttachedImage({
        data: base64,
        mimeType: file.type
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !attachedImage) || isLoading) return;

    // --- INSTANT STATE UPDATE ---
    const currentInput = input;
    const currentImage = attachedImage;
    let chatId = currentChatId;
    
    setInput('');
    setAttachedImage(null);
    setIsLoading(true);
    setError(null);

    // Create new chat if none selected
    if (currentUser && !chatId) {
      try {
        const untitledCount = chats.filter(c => c.title.startsWith(t.untitled)).length;
        const title = `${t.untitled} ${untitledCount + 1}`;
        const chatDoc = await addDoc(collection(db, 'chats'), {
          uid: currentUser.uid,
          title: title,
          timestamp: Date.now()
        });
        chatId = chatDoc.id;
        setCurrentChatId(chatId);
      } catch (err) {
        console.error("Error creating chat:", err);
        setIsLoading(false);
        return;
      }
    }

    const userMessage: Message = { 
      role: 'user', 
      chatId: chatId || 'guest_chat',
      content: currentInput || "", 
      timestamp: Date.now(),
      uid: currentUser?.uid || "guest"
    };

    if (currentImage) {
      userMessage.image = {
        data: currentImage.data,
        mimeType: currentImage.mimeType
      };
    }

    // --- INSTANT STATE UPDATE ---
    setMessages((prev) => [...prev, userMessage]);

    try {
      if (currentUser && chatId) {
        // Only saving for authenticated users
        const { id, ...msgData } = userMessage; 
        const cleanMsg = JSON.parse(JSON.stringify(msgData));
        await addDoc(collection(db, 'messages'), cleanMsg);
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
      
      const history = messages.slice(-10).map(msg => ({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: msg.image ? [
          { inlineData: { data: msg.image.data, mimeType: msg.image.mimeType } },
          { text: msg.content || "Опиши это изображение" }
        ] : [{ text: msg.content }]
      }));

      const userParts: any[] = [];
      if (currentImage) {
        userParts.push({ inlineData: { data: currentImage.data, mimeType: currentImage.mimeType } });
      }
      if (currentInput.trim()) {
        userParts.push({ text: currentInput });
      } else if (currentImage) {
        userParts.push({ text: "Опиши это изображение" });
      }

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [...history, { role: 'user', parts: userParts }],
        config: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 2048,
          systemInstruction: "Ты - ИИдеально, продвинутый ИИ помощник. Твоя цель - давать идеальные, точные и полезные ответы на русском языке. Будь вежливым и профессиональным. Ты можешь анализировать изображения."
        }
      });

      const assistantMessage: Message = { 
        role: 'assistant', 
        chatId: chatId || 'guest_chat',
        content: response.text || "Извините, я не смог сгенерировать ответ.",
        timestamp: Date.now(),
        uid: currentUser?.uid || "guest"
      };
      
      if (currentUser && chatId) {
        const cleanAssistantMsg = JSON.parse(JSON.stringify(assistantMessage));
        await addDoc(collection(db, 'messages'), cleanAssistantMsg);
      } else {
        setMessages((prev) => [...prev, assistantMessage]);
      }
    } catch (err: any) {
      setError(err.message);
      console.error('Chat error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const createNewChat = () => {
    setCurrentChatId(null);
    setMessages([]);
    setIsSidebarOpen(false);
  };

      const deleteChat = async (chatId: string) => {
    if (!currentUser) return;
    try {
      // Delete chat document
      await deleteDoc(doc(db, 'chats', chatId));
      
      // Delete all messages associated with this chat
      const q = query(
        collection(db, 'messages'), 
        where('chatId', '==', chatId),
        where('uid', '==', currentUser.uid)
      );
      const snapshot = await getDocs(q);
      const batch = writeBatch(db);
      snapshot.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();

      if (currentChatId === chatId) {
        setCurrentChatId(null);
        setMessages([]);
      }
    } catch (err) {
      console.error("Error deleting chat:", err);
    }
  };

  const clearChat = async () => {
    if (currentUser) {
      if (currentChatId) {
        await deleteChat(currentChatId);
      } else {
        try {
          const q = query(collection(db, 'messages'), where('uid', '==', currentUser.uid));
          const snapshot = await getDocs(q);
          const batch = writeBatch(db);
          snapshot.docs.forEach((doc) => batch.delete(doc.ref));
          
          // Also delete all chats
          const cq = query(collection(db, 'chats'), where('uid', '==', currentUser.uid));
          const cSnapshot = await getDocs(cq);
          cSnapshot.docs.forEach((doc) => batch.delete(doc.ref));

          await batch.commit();
          setCurrentChatId(null);
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, 'messages');
        }
      }
    } else {
      setMessages([]);
    }
    setError(null);
    setShowClearConfirm(false);
  };

  const renameChat = async (chatId: string, newTitle: string) => {
    if (!currentUser || !newTitle.trim()) return;
    try {
      await setDoc(doc(db, 'chats', chatId), { title: newTitle }, { merge: true });
      setIsEditingTitle(null);
    } catch (err) {
      console.error("Error renaming chat:", err);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
      } else if (authMode === 'register') {
        await createUserWithEmailAndPassword(auth, authEmail, authPassword);
      } else if (authMode === 'reset') {
        await sendPasswordResetEmail(auth, authEmail);
        setAuthError("Ссылка для сброса пароля отправлена на почту.");
        return;
      }
      setShowAuthModal(false);
      setIsAppLaunched(true);
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleGoogleAuth = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setShowAuthModal(false);
      setIsAppLaunched(true);
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleLaunch = () => {
    if (!currentUser) {
      setShowAuthModal(true);
    } else {
      setIsAppLaunched(true);
    }
  };

  if (!isAppLaunched) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] font-sans selection:bg-purple-500/30 overflow-x-hidden">
        {/* Auth Modal */}
        <AnimatePresence>
          {showAuthModal && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md"
            >
              <motion.div 
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="w-full max-w-md bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-3xl p-8 shadow-2xl relative"
              >
                <button 
                  onClick={() => {
                    setShowAuthModal(false);
                    setIsAppLaunched(true); // Free version
                  }}
                  className="absolute top-6 right-6 p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-full transition-colors text-gray-500"
                >
                  <X className="w-5 h-5" />
                </button>

                <div className="text-center mb-8">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-600 to-blue-500 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-purple-500/20">
                    <Sparkles className="w-8 h-8 text-white" />
                  </div>
                  <h2 className="text-2xl font-bold">
                    {t.authTitle}
                  </h2>
                  <p className="text-[var(--text-secondary)] text-sm mt-2">
                    {t.authDesc}
                  </p>
                </div>

                <div className="mt-4 space-y-4">
                  <button 
                    onClick={handleGoogleAuth}
                    className="w-full py-4 bg-white dark:bg-zinc-800 border border-[var(--border-color)] rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-gray-50 dark:hover:bg-zinc-700 transition-all shadow-xl shadow-black/5"
                  >
                    <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-6 h-6" alt="Google" />
                    {t.googleAuth}
                  </button>

                  {authError && (
                    <p className="text-xs text-center text-red-500 px-2">
                      {authError}
                    </p>
                  )}

                  <div className="h-px bg-[var(--border-color)] my-6" />
                  
                  <button 
                    onClick={() => {
                      setShowAuthModal(false);
                      setIsAppLaunched(true);
                    }}
                    className="w-full py-3 text-xs text-gray-500 hover:text-purple-600 font-medium transition-colors"
                  >
                    {t.guestMode}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigation */}
        <nav className="fixed top-0 w-full z-50 border-[var(--border-color)] bg-[var(--bg-primary)]/80 backdrop-blur-xl transition-colors">
          <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
            <div className="flex items-center gap-3 group cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-500/20 group-hover:scale-110 transition-transform">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <span className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">{t.appName}</span>
            </div>
            
            <div className="hidden md:flex items-center gap-1">
              <div className="flex items-center gap-2 mr-6 text-sm font-semibold text-[var(--text-secondary)]">
                <a href="#features" className="hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5 px-4 py-2 rounded-xl transition-all">{t.features}</a>
                <a href="#about" className="hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5 px-4 py-2 rounded-xl transition-all">{t.about}</a>
              </div>
              
              <div className="flex items-center gap-3 border-l border-[var(--border-color)] pl-6">
                <button
                  onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                  className="p-2.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-2xl transition-all text-[var(--text-secondary)] hover:text-purple-600"
                  title={t.theme}
                >
                  {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                </button>

                <button 
                  onClick={handleLaunch}
                  className="px-7 py-3 bg-purple-600 text-white rounded-2xl hover:bg-purple-500 transition-all font-bold flex items-center gap-2 shadow-xl shadow-purple-600/20 active:scale-95 ml-2"
                >
                  {currentUser ? t.toChat : t.launchApp} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <button className="md:hidden p-2 text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/5 rounded-xl">
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </nav>

        {/* Hero Section */}
        <section className="relative pt-40 pb-20 px-4">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-[500px] bg-purple-600/10 dark:bg-purple-600/20 blur-[120px] rounded-full -z-10 opacity-50" />
          <div className="max-w-5xl mx-auto text-center space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <span className="px-4 py-1.5 rounded-full bg-black/5 dark:bg-white/5 border border-[var(--border-color)] text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider mb-6 inline-block">
                {t.heroTag}
              </span>
              <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.1]">
                {t.heroTitlePrefix} <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-blue-600">{t.heroTitleHighlight}</span> <br /> {t.heroTitleSuffix}
              </h1>
              <div className="mt-8 space-y-6 max-w-3xl mx-auto">
                <p className="text-lg md:text-xl text-[var(--text-secondary)] leading-relaxed">
                  {t.heroDesc}
                </p>
                <div className="flex flex-wrap justify-center gap-x-8 gap-y-4 text-sm font-medium text-purple-600 dark:text-purple-400">
                  <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {t.check1}</span>
                  <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {t.check2}</span>
                  <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {t.check3}</span>
                  <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {t.check4}</span>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2, duration: 0.6 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4"
            >
              <button 
                onClick={handleLaunch}
                className="w-full sm:w-auto px-8 py-4 bg-purple-600 text-white rounded-2xl font-bold text-lg hover:bg-purple-500 transition-all shadow-xl shadow-purple-600/20 flex items-center justify-center gap-2 group active:scale-95"
              >
                {t.startFree} <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </motion.div>


          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-24 px-4 bg-black/[0.01] dark:bg-white/[0.02]">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4">{t.featTitle}</h2>
              <p className="text-[var(--text-secondary)]">{t.featSubtitle}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  icon: <Zap className="w-6 h-6 text-yellow-500" />,
                  title: t.feat1Title,
                  desc: t.feat1Desc
                },
                {
                  icon: <Shield className="w-6 h-6 text-green-500" />,
                  title: t.feat2Title,
                  desc: t.feat2Desc
                },
                {
                  icon: <Globe className="w-6 h-6 text-blue-500" />,
                  title: t.feat3Title,
                  desc: t.feat3Desc
                }
              ].map((feature, i) => (
                <motion.div 
                  key={i} 
                  whileHover={{ y: -8, scale: 1.02 }}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1, type: "spring", stiffness: 300 }}
                  className="p-10 rounded-[2.5rem] bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-purple-500/40 transition-all shadow-sm hover:shadow-2xl hover:shadow-purple-500/5 group"
                >
                  <div className="w-14 h-14 rounded-2xl bg-purple-600/10 dark:bg-purple-600/20 flex items-center justify-center mb-8 group-hover:scale-110 transition-transform text-purple-600 dark:text-purple-400">
                    {feature.icon}
                  </div>
                  <h3 className="text-2xl font-bold mb-4">{feature.title}</h3>
                  <p className="text-[var(--text-secondary)] leading-relaxed text-base">{feature.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* About Us Section */}
        <section id="about" className="py-24 px-4 bg-gradient-to-b from-transparent to-purple-500/5">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 text-sm font-medium mb-8">
              <User className="w-4 h-4" /> {t.aboutProj}
            </div>
            <h2 className="text-3xl md:text-4xl font-bold mb-6">{t.aboutTitle}</h2>
            <p className="text-xl text-[var(--text-secondary)] leading-relaxed mb-12">
              {t.aboutDesc}
            </p>

            <motion.div 
              whileHover={{ scale: 1.01 }}
              className="relative p-8 md:p-16 rounded-[4rem] bg-gradient-to-b from-[var(--bg-secondary)] to-[var(--bg-primary)] border border-[var(--border-color)] shadow-2xl overflow-hidden group"
            >
              <div className="absolute top-0 right-0 p-12 opacity-[0.05] dark:opacity-[0.1] group-hover:opacity-20 transition-opacity">
                <Coffee className="w-40 h-40 text-purple-500 rotate-12" />
              </div>
              
              <div className="relative z-10 flex flex-col items-center gap-6">
                <div className="w-20 h-20 rounded-3xl bg-purple-600 flex items-center justify-center text-white shadow-xl shadow-purple-600/20">
                  <Coffee className="w-10 h-10" />
                </div>
                <div>
                  <h3 className="text-3xl font-bold mb-4">{t.supportAuthor}</h3>
                  <p className="text-[var(--text-secondary)] mb-8 max-w-sm mx-auto text-lg leading-relaxed">
                    {t.supportText}
                  </p>
                </div>
                
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full max-w-sm">
                  <div className="flex-1 w-full p-4 rounded-2xl bg-gray-100 dark:bg-black/40 border border-[var(--border-color)] flex items-center justify-between group/card">
                    <div className="flex items-center gap-3">
                      <CreditCard className="w-5 h-5 text-purple-600" />
                      <div className="text-left">
                        <p className="text-[10px] uppercase font-bold text-gray-500">Kaspi Gold</p>
                        <p className="text-lg font-mono font-bold tracking-wider">+7 775 047 2100</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText('+77750472100');
                        alert(t.copyCard);
                      }}
                      className="p-2 hover:bg-purple-600/10 rounded-lg text-purple-600 transition-colors"
                      title="Копировать номер"
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                  <Heart className="w-3 h-3 text-red-500 fill-red-500" /> {t.thanks}
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Footer */}
        <footer className="py-12 border-t border-[var(--border-color)] text-center">
          <div className="max-w-7xl mx-auto px-4">
            <div className="flex items-center justify-center gap-2 mb-6">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-purple-600 to-blue-500 flex items-center justify-center shadow-lg shadow-purple-500/20">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-[var(--text-primary)]">{t.appName}</span>
            </div>
            <p className="text-gray-500 text-sm">© 2026 {t.appName}. {t.footerDesc}</p>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] font-sans selection:bg-purple-500/30 flex overflow-hidden">
      {/* Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <>
            {/* Mobile Overlay */}
            <motion.div
              key="sidebar-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
            />
            
            <motion.div
              key="sidebar-content"
              initial={{ x: -300, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -300, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 z-50 w-72 bg-[var(--bg-secondary)] border-r border-[var(--border-color)] shadow-2xl flex flex-col md:static md:shadow-none md:z-0"
            >
            <div className="p-4 border-b border-[var(--border-color)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-600" />
                <span className="font-bold">{t.history}</span>
              </div>
              <button 
                onClick={() => setIsSidebarOpen(false)}
                className="md:hidden p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="p-4">
              <button 
                onClick={createNewChat}
                className="w-full py-3.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-purple-600/20 active:scale-[0.98]"
              >
                <UserPlus className="w-4 h-4" /> {t.newChat}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {!currentUser ? (
                <div className="p-6 text-center bg-white/50 dark:bg-zinc-900/50 rounded-2xl border border-[var(--border-color)]">
                  <p className="text-xs text-gray-500 mb-4 text-balance">{t.authDesc}.</p>
                  <button 
                    onClick={() => setShowAuthModal(true)}
                    className="w-full py-2.5 bg-white dark:bg-zinc-800 border border-[var(--border-color)] rounded-xl text-sm font-semibold hover:bg-gray-50 dark:hover:bg-zinc-700 transition-colors"
                  >
                    {t.toChat}
                  </button>
                </div>
              ) : chats.length === 0 ? (
                <div className="p-12 text-center opacity-40">
                  <Bot className="w-12 h-12 mx-auto mb-4" />
                  <p className="text-xs">{t.history === 'История' ? 'У вас пока нет чатов' : 'Сізде әлі чаттар жоқ'}</p>
                </div>
              ) : (
                chats.map((chat) => (
                  <div key={chat.id} className="relative">
                    <div
                      className={cn(
                        "w-full p-3.5 rounded-[1.25rem] text-left text-sm transition-all flex items-center gap-3 relative border group/chat",
                        currentChatId === chat.id 
                          ? "bg-purple-600/10 border-purple-500/30 text-purple-600 font-semibold shadow-sm" 
                          : "hover:bg-purple-500/5 dark:hover:bg-white/5 border-transparent text-[var(--text-secondary)] hover:text-purple-600"
                      )}
                    >
                      {isEditingTitle === chat.id ? (
                        <div className="flex-1 flex items-center gap-2" onClick={e => e.stopPropagation()}>
                          <input
                            autoFocus
                            value={editTitleValue}
                            onChange={e => setEditTitleValue(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') renameChat(chat.id, editTitleValue);
                              if (e.key === 'Escape') setIsEditingTitle(null);
                            }}
                            className="flex-1 bg-white dark:bg-black/40 border border-purple-500/50 rounded-lg px-2 py-1 text-sm outline-none"
                          />
                          <button onClick={() => renameChat(chat.id, editTitleValue)} className="text-green-500 hover:scale-110 transition-transform">
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button 
                            className="flex-1 truncate text-left"
                            onClick={() => {
                              setCurrentChatId(chat.id);
                              setIsSidebarOpen(false);
                            }}
                          >
                            {chat.title}
                          </button>
                          
                          <div className="flex items-center gap-1 opacity-0 group-hover/chat:opacity-100 transition-opacity">
                            <button 
                              onClick={() => {
                                setIsEditingTitle(chat.id);
                                setEditTitleValue(chat.title);
                              }}
                              className="p-1.5 hover:bg-purple-500/10 rounded-md text-gray-400 hover:text-purple-600 transition-colors"
                              title={t.renameChat}
                            >
                              <Settings className="w-3.5 h-3.5 outline-none" />
                            </button>
                            <button 
                              onClick={() => deleteChat(chat.id)}
                              className="p-1.5 hover:bg-red-500/10 rounded-md text-gray-400 hover:text-red-500 transition-colors"
                              title={t.deleteChat}
                            >
                              <Trash2 className="w-3.5 h-3.5 outline-none" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            
            <div className="p-4 border-t border-[var(--border-color)]">
              <button 
                onClick={() => setShowSettings(true)}
                className="w-full flex items-center gap-3 p-3 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl transition-all"
              >
                <div className="w-8 h-8 rounded-full bg-purple-600/10 flex items-center justify-center">
                  <User className="w-4 h-4 text-purple-600" />
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-sm font-semibold truncate">{currentUser?.email || t.guest}</p>
                  <p className="text-[10px] text-gray-500">{t.accountSettings}</p>
                </div>
                <Settings className="w-4 h-4 text-gray-400" />
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>

      <div className="flex-1 flex flex-col min-w-0 relative h-screen">
        {/* Modals */}
      <AnimatePresence>
        {showClearConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-3xl p-8 shadow-2xl text-center"
            >
              <div className="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-8 h-8 text-red-500" />
              </div>
              <h3 className="text-xl font-bold mb-2">{t.confirmDelete}</h3>
              <p className="text-[var(--text-secondary)] text-sm mb-8">{t.confirmDeleteDesc}</p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowClearConfirm(false)}
                  className="flex-1 py-3 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 rounded-xl font-semibold transition-all"
                >
                  {t.cancel}
                </button>
                <button 
                  onClick={clearChat}
                  className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white rounded-xl font-semibold transition-all"
                >
                  {t.delete}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {showSettings && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-3xl p-8 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Settings className="w-5 h-5 text-purple-500" /> {t.settings}
                </h3>
                <button onClick={() => setShowSettings(false)} className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-full text-gray-500">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-6">
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider ml-1">{t.theme}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'light', icon: <Sun className="w-4 h-4" />, label: t.light },
                      { id: 'dark', icon: <Moon className="w-4 h-4" />, label: t.dark },
                      { id: 'system', icon: <Monitor className="w-4 h-4" />, label: t.system }
                    ].map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setTheme(t.id as any)}
                        className={cn(
                          "flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all",
                          theme === t.id 
                            ? "bg-purple-600/10 border-purple-500 text-purple-600 dark:text-purple-400" 
                            : "bg-black/5 dark:bg-white/5 border-transparent text-gray-500 hover:text-[var(--text-primary)]"
                        )}
                      >
                        {t.icon}
                        <span className="text-[10px] font-bold">{t.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider ml-1">{t.language}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'ru', label: 'Русский' },
                      { id: 'kk', label: 'Қазақша' }
                    ].map((l) => (
                      <button
                        key={l.id}
                        onClick={() => setLanguage(l.id as any)}
                        className={cn(
                          "py-3 rounded-2xl border transition-all font-bold text-sm",
                          language === l.id 
                            ? "bg-purple-600/10 border-purple-500 text-purple-600 dark:text-purple-400" 
                            : "bg-black/5 dark:bg-white/5 border-transparent text-gray-500 hover:text-[var(--text-primary)]"
                        )}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 bg-black/5 dark:bg-white/5 rounded-2xl border border-[var(--border-color)] space-y-4">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{t.account}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-purple-600/10 flex items-center justify-center">
                        <User className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div className="max-w-[150px]">
                        <p className="text-sm font-medium truncate">{currentUser ? currentUser.displayName || currentUser.email : t.guest}</p>
                        <p className="text-xs text-gray-500">{currentUser ? t.cloudSync : t.localStorage}</p>
                      </div>
                    </div>
                    {currentUser ? (
                      <button 
                        onClick={handleLogout}
                        className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                        title={t.logout}
                      >
                        <LogOut className="w-5 h-5" />
                      </button>
                    ) : (
                      <button 
                        onClick={() => {
                          setShowSettings(false);
                          setShowAuthModal(true);
                        }}
                        className="text-xs text-purple-600 dark:text-purple-400 font-bold hover:underline"
                      >
                        {t.login}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-color)] bg-[var(--bg-primary)]/80 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors text-gray-500"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setIsAppLaunched(false)}>
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-purple-600 to-blue-500 flex items-center justify-center shadow-lg shadow-purple-500/20">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div className="hidden sm:block">
                <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                  {t.appName}
                </h1>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-1">
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl transition-all text-gray-500 hover:text-purple-600"
              title={t.theme}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              onClick={createNewChat}
              className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors text-purple-600 hidden sm:flex"
              title={t.newChat}
            >
              <UserPlus className="w-5 h-5" />
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleImport} 
              accept=".json" 
              className="hidden" 
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-2.5 hover:bg-purple-600/10 dark:hover:bg-purple-600/20 rounded-xl transition-all text-gray-700 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 group focus:ring-2 focus:ring-purple-500/50 outline-none"
              title={t.importChat}
            >
              <Globe className="w-5 h-5 group-hover:rotate-12 transition-transform" />
            </button>
            <button
              onClick={downloadChat}
              className="p-2.5 hover:bg-purple-600/10 dark:hover:bg-purple-600/20 rounded-xl transition-all text-gray-700 dark:text-gray-400 hover:text-green-600 dark:hover:text-green-400 group focus:ring-2 focus:ring-purple-500/50 outline-none"
              title={t.downloadChat}
            >
              <Smartphone className="w-5 h-5 group-hover:-translate-y-0.5 transition-transform" />
            </button>
            <button
              onClick={() => setShowClearConfirm(true)}
              className="p-2.5 hover:bg-red-600/10 dark:hover:bg-red-600/20 rounded-xl transition-all text-gray-700 dark:text-gray-400 hover:text-red-500 group focus:ring-2 focus:ring-red-500/50 outline-none"
              title={t.confirmDelete}
            >
              <Trash2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="p-2.5 hover:bg-purple-600/10 dark:hover:bg-purple-600/20 rounded-xl transition-all text-gray-700 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 group focus:ring-2 focus:ring-purple-500/50 outline-none"
              title={t.settings}
            >
              <Settings className="w-5 h-5 group-hover:rotate-45 transition-transform" />
            </button>
            <button
              onClick={() => setIsAppLaunched(false)}
              className="p-2 hover:bg-purple-600/10 dark:hover:bg-purple-600/20 rounded-xl transition-all text-gray-700 dark:text-gray-400 group"
              title={t.toMain}
            >
              <X className="w-5 h-5 group-hover:scale-110 transition-transform" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Chat Area */}
      <main className="flex-1 overflow-y-auto px-4 py-8 pb-32">
        <div className="max-w-4xl mx-auto">
          {messages.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-6"
          >
            <div className="w-20 h-20 rounded-3xl bg-black/5 dark:bg-white/5 flex items-center justify-center mb-4">
              <Bot className="w-10 h-10 text-purple-600 dark:text-purple-400" />
            </div>
            <h2 className="text-3xl font-bold">{t.welcome}</h2>
            <p className="text-[var(--text-secondary)] max-w-md">
              {t.chatIntro}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-lg mt-8">
              {t.suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => setInput(suggestion)}
                  className="p-5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-[1.75rem] text-left transition-all hover:scale-[1.02] active:scale-[0.98] group shadow-sm hover:shadow-md hover:border-purple-200 dark:hover:border-purple-500/30"
                >
                  <p className="text-sm font-medium text-[var(--text-primary)] group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">{suggestion}</p>
                </button>
              ))}
            </div>
          </motion.div>
        ) : (
          <div className="space-y-6">
            <AnimatePresence initial={false} mode="popLayout">
              {messages.map((msg, idx) => (
                <motion.div
                  key={msg.id || idx}
                  layout
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ 
                    type: "spring", 
                    stiffness: 400, 
                    damping: 30,
                    opacity: { duration: 0.2 }
                  }}
                  className={cn(
                    "flex gap-4 group",
                    msg.role === 'user' ? "flex-row-reverse" : "flex-row"
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-1 text-white shadow-sm",
                    msg.role === 'user' ? "bg-purple-600" : "bg-purple-600 dark:bg-purple-600"
                  )}>
                    {msg.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
                  </div>
                  <div className={cn(
                    "max-w-[85%] px-5 py-4 rounded-[2rem] text-[15px] leading-relaxed shadow-sm transition-all",
                    msg.role === 'user' 
                      ? "bg-purple-600 text-white shadow-xl shadow-purple-500/20" 
                      : "bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-primary)] shadow-lg shadow-black/5 dark:shadow-none font-medium"
                  )}>
                    <div className="prose prose-sm max-w-none dark:prose-invert prose-p:leading-relaxed prose-pre:bg-black/5 dark:prose-pre:bg-white/5 prose-pre:border prose-pre:border-[var(--border-color)]">
                      {msg.image && (
                        <img 
                          src={`data:${msg.image.mimeType};base64,${msg.image.data}`} 
                          alt="Uploaded content" 
                          className="max-w-full rounded-xl mb-3 shadow-sm border border-[var(--border-color)]"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            
            {isLoading && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex gap-4"
              >
                <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shrink-0 text-white shadow-lg shadow-indigo-500/20">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="bg-indigo-50/50 dark:bg-indigo-500/5 border border-indigo-500/10 px-4 py-3 rounded-2xl flex items-center gap-3 shadow-sm">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce" />
                  </div>
                  <span className="text-xs font-medium text-indigo-600/80 dark:text-indigo-400">{t.typing}</span>
                </div>
              </motion.div>
            )}

            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-600 dark:text-red-400 text-sm flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                {t.error}: {error}.
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>
    </main>

      {/* Input Area */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-[var(--bg-primary)] via-[var(--bg-primary)]/90 to-transparent backdrop-blur-sm">
        <div className="max-w-4xl mx-auto">
          {attachedImage && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-3 relative inline-block p-1 bg-white dark:bg-zinc-800 rounded-xl border border-purple-500/30 shadow-lg"
            >
              <img 
                src={`data:${attachedImage.mimeType};base64,${attachedImage.data}`} 
                className="w-20 h-20 object-cover rounded-lg"
                alt="Attachment preview"
                referrerPolicy="no-referrer"
              />
              <button 
                onClick={() => setAttachedImage(null)}
                className="absolute -top-2 -right-2 p-1 bg-red-600 text-white rounded-full shadow-md hover:bg-red-500 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </motion.div>
          )}

          <form 
            onSubmit={handleSubmit}
            className="relative flex items-center gap-2 bg-[var(--bg-secondary)] border border-[var(--border-color)] p-2 rounded-2xl focus-within:border-purple-500/50 shadow-2xl backdrop-blur-lg transition-all duration-300 hover:shadow-purple-500/10"
          >
            <input
              type="file"
              ref={imageInputRef}
              onChange={handleImageUpload}
              accept="image/*"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl transition-colors text-gray-500"
              title={t.attachPhoto}
            >
              <Image className="w-5 h-5" />
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.placeholder}
              className="flex-1 bg-transparent border-none focus:ring-0 px-2 py-2 text-sm placeholder:text-gray-500 dark:placeholder:text-gray-400 text-[var(--text-primary)]"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading || (!input.trim() && !attachedImage)}
              className={cn(
                "p-2.5 rounded-xl transition-all flex items-center justify-center",
                (input.trim() || attachedImage) && !isLoading 
                  ? "bg-purple-600 text-white hover:bg-purple-500 shadow-lg shadow-purple-500/20" 
                  : "bg-black/5 dark:bg-white/5 text-gray-400 dark:text-gray-600 cursor-not-allowed"
              )}
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
          <p className="text-[10px] text-center text-gray-600 dark:text-gray-400 mt-3 flex items-center justify-center gap-1">
            <Smartphone className="w-3 h-3" /> {t.optimized}
          </p>
        </div>
      </div>
    </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
