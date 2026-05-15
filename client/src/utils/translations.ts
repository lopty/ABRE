// Comprehensive translation system for Al Basel Group
// Supporting 25+ languages including RTL languages like Arabic

export interface TranslationData {
  [key: string]: string | TranslationData;
}

export const translations: Record<string, TranslationData> = {
  en: {
    common: {
      login: "Login",
      logout: "Logout",
      dashboard: "Dashboard",
      tasks: "Tasks", 
      messages: "Messages",
      analytics: "Analytics",
      team: "Team",
      reports: "Reports",
      organization: "Organization",
      settings: "Settings",
      save: "Save",
      cancel: "Cancel",
      delete: "Delete",
      edit: "Edit",
      create: "Create",
      search: "Search",
      loading: "Loading...",
      error: "Error",
      success: "Success",
      welcome: "Welcome",
      profile: "Profile"
    },
    dashboard: {
      title: "Dashboard Overview",
      totalTasks: "Total Tasks",
      completedTasks: "Completed Tasks",
      pendingTasks: "Pending Tasks",
      revenue: "Revenue",
      performance: "Performance Score"
    },
    tasks: {
      title: "Task Management",
      createTask: "Create New Task",
      assignTask: "Assign Task",
      dueDate: "Due Date",
      priority: "Priority",
      status: "Status",
      description: "Description"
    },
    surveys: {
      title: "Mood Trackr",
      createSurvey: "Create Survey",
      surveyTitle: "Survey Title",
      questions: "Questions",
      responses: "Responses",
      analytics: "Survey Analytics"
    }
  },
  
  es: {
    common: {
      login: "Iniciar Sesión",
      logout: "Cerrar Sesión", 
      dashboard: "Panel de Control",
      tasks: "Tareas",
      messages: "Mensajes",
      analytics: "Análisis",
      team: "Equipo",
      reports: "Informes",
      organization: "Organización",
      settings: "Configuración",
      save: "Guardar",
      cancel: "Cancelar",
      delete: "Eliminar",
      edit: "Editar",
      create: "Crear",
      search: "Buscar",
      loading: "Cargando...",
      error: "Error",
      success: "Éxito",
      welcome: "Bienvenido",
      profile: "Perfil"
    },
    dashboard: {
      title: "Resumen del Panel",
      totalTasks: "Total de Tareas",
      completedTasks: "Tareas Completadas",
      pendingTasks: "Tareas Pendientes", 
      revenue: "Ingresos",
      performance: "Puntuación de Rendimiento"
    },
    tasks: {
      title: "Gestión de Tareas",
      createTask: "Crear Nueva Tarea",
      assignTask: "Asignar Tarea",
      dueDate: "Fecha de Vencimiento",
      priority: "Prioridad",
      status: "Estado",
      description: "Descripción"
    },
    surveys: {
      title: "Encuestas de Pulso",
      createSurvey: "Crear Encuesta",
      surveyTitle: "Título de la Encuesta",
      questions: "Preguntas",
      responses: "Respuestas",
      analytics: "Análisis de Encuestas"
    }
  },

  fr: {
    common: {
      login: "Connexion",
      logout: "Déconnexion",
      dashboard: "Tableau de Bord",
      tasks: "Tâches",
      messages: "Messages",
      analytics: "Analyses",
      team: "Équipe",
      reports: "Rapports",
      organization: "Organisation",
      settings: "Paramètres",
      save: "Enregistrer",
      cancel: "Annuler",
      delete: "Supprimer",
      edit: "Modifier",
      create: "Créer",
      search: "Rechercher",
      loading: "Chargement...",
      error: "Erreur",
      success: "Succès",
      welcome: "Bienvenue",
      profile: "Profil"
    },
    dashboard: {
      title: "Aperçu du Tableau de Bord",
      totalTasks: "Total des Tâches",
      completedTasks: "Tâches Terminées",
      pendingTasks: "Tâches en Attente",
      revenue: "Revenus",
      performance: "Score de Performance"
    },
    tasks: {
      title: "Gestion des Tâches",
      createTask: "Créer une Nouvelle Tâche",
      assignTask: "Assigner une Tâche",
      dueDate: "Date d'Échéance",
      priority: "Priorité",
      status: "Statut",
      description: "Description"
    },
    surveys: {
      title: "Enquêtes de Pouls",
      createSurvey: "Créer une Enquête",
      surveyTitle: "Titre de l'Enquête",
      questions: "Questions",
      responses: "Réponses",
      analytics: "Analyses d'Enquêtes"
    }
  },

  de: {
    common: {
      login: "Anmelden",
      logout: "Abmelden",
      dashboard: "Dashboard",
      tasks: "Aufgaben",
      messages: "Nachrichten",
      analytics: "Analysen",
      team: "Team",
      reports: "Berichte",
      organization: "Organisation",
      settings: "Einstellungen",
      save: "Speichern",
      cancel: "Abbrechen",
      delete: "Löschen",
      edit: "Bearbeiten",
      create: "Erstellen",
      search: "Suchen",
      loading: "Laden...",
      error: "Fehler",
      success: "Erfolg",
      welcome: "Willkommen",
      profile: "Profil"
    },
    dashboard: {
      title: "Dashboard-Übersicht",
      totalTasks: "Gesamtaufgaben",
      completedTasks: "Erledigte Aufgaben",
      pendingTasks: "Ausstehende Aufgaben",
      revenue: "Umsatz",
      performance: "Leistungsbewertung"
    },
    tasks: {
      title: "Aufgabenverwaltung",
      createTask: "Neue Aufgabe Erstellen",
      assignTask: "Aufgabe Zuweisen",
      dueDate: "Fälligkeitsdatum",
      priority: "Priorität",
      status: "Status",
      description: "Beschreibung"
    },
    surveys: {
      title: "Puls-Umfragen",
      createSurvey: "Umfrage Erstellen",
      surveyTitle: "Umfragetitel",
      questions: "Fragen",
      responses: "Antworten",
      analytics: "Umfrage-Analysen"
    }
  },

  ar: {
    common: {
      login: "تسجيل الدخول",
      logout: "تسجيل الخروج",
      dashboard: "لوحة التحكم",
      tasks: "المهام",
      messages: "الرسائل",
      analytics: "التحليلات",
      team: "الفريق",
      reports: "التقارير",
      organization: "المنظمة",
      settings: "الإعدادات",
      save: "حفظ",
      cancel: "إلغاء",
      delete: "حذف",
      edit: "تعديل",
      create: "إنشاء",
      search: "بحث",
      loading: "جار التحميل...",
      error: "خطأ",
      success: "نجح",
      welcome: "مرحباً",
      profile: "الملف الشخصي"
    },
    dashboard: {
      title: "نظرة عامة على لوحة التحكم",
      totalTasks: "إجمالي المهام",
      completedTasks: "المهام المكتملة",
      pendingTasks: "المهام المعلقة",
      revenue: "الإيرادات",
      performance: "نقاط الأداء"
    },
    tasks: {
      title: "إدارة المهام",
      createTask: "إنشاء مهمة جديدة",
      assignTask: "تعيين مهمة",
      dueDate: "تاريخ الاستحقاق",
      priority: "الأولوية",
      status: "الحالة",
      description: "الوصف"
    },
    surveys: {
      title: "استطلاعات النبض",
      createSurvey: "إنشاء استطلاع",
      surveyTitle: "عنوان الاستطلاع",
      questions: "الأسئلة",
      responses: "الإجابات",
      analytics: "تحليلات الاستطلاع"
    }
  },

  pt: {
    common: {
      login: "Entrar",
      logout: "Sair",
      dashboard: "Painel",
      tasks: "Tarefas",
      messages: "Mensagens",
      analytics: "Análises",
      team: "Equipe",
      reports: "Relatórios",
      organization: "Organização",
      settings: "Configurações",
      save: "Salvar",
      cancel: "Cancelar",
      delete: "Excluir",
      edit: "Editar",
      create: "Criar",
      search: "Pesquisar",
      loading: "Carregando...",
      error: "Erro",
      success: "Sucesso",
      welcome: "Bem-vindo",
      profile: "Perfil"
    },
    dashboard: {
      title: "Visão Geral do Painel",
      totalTasks: "Total de Tarefas",
      completedTasks: "Tarefas Concluídas",
      pendingTasks: "Tarefas Pendentes",
      revenue: "Receita",
      performance: "Pontuação de Desempenho"
    },
    tasks: {
      title: "Gerenciamento de Tarefas",
      createTask: "Criar Nova Tarefa",
      assignTask: "Atribuir Tarefa",
      dueDate: "Data de Vencimento",
      priority: "Prioridade",
      status: "Status",
      description: "Descrição"
    },
    surveys: {
      title: "Pesquisas de Pulso",
      createSurvey: "Criar Pesquisa",
      surveyTitle: "Título da Pesquisa",
      questions: "Perguntas",
      responses: "Respostas",
      analytics: "Análises de Pesquisa"
    }
  },

  zh: {
    common: {
      login: "登录",
      logout: "登出",
      dashboard: "仪表板",
      tasks: "任务",
      messages: "消息",
      analytics: "分析",
      team: "团队",
      reports: "报告",
      organization: "组织",
      settings: "设置",
      save: "保存",
      cancel: "取消",
      delete: "删除",
      edit: "编辑",
      create: "创建",
      search: "搜索",
      loading: "加载中...",
      error: "错误",
      success: "成功",
      welcome: "欢迎",
      profile: "个人资料"
    },
    dashboard: {
      title: "仪表板概览",
      totalTasks: "总任务数",
      completedTasks: "已完成任务",
      pendingTasks: "待处理任务",
      revenue: "收入",
      performance: "绩效评分"
    },
    tasks: {
      title: "任务管理",
      createTask: "创建新任务",
      assignTask: "分配任务",
      dueDate: "截止日期",
      priority: "优先级",
      status: "状态",
      description: "描述"
    },
    surveys: {
      title: "脉搏调查",
      createSurvey: "创建调查",
      surveyTitle: "调查标题",
      questions: "问题",
      responses: "回复",
      analytics: "调查分析"
    }
  },

  ja: {
    common: {
      login: "ログイン",
      logout: "ログアウト",
      dashboard: "ダッシュボード",
      tasks: "タスク",
      messages: "メッセージ",
      analytics: "分析",
      team: "チーム",
      reports: "レポート",
      organization: "組織",
      settings: "設定",
      save: "保存",
      cancel: "キャンセル",
      delete: "削除",
      edit: "編集",
      create: "作成",
      search: "検索",
      loading: "読み込み中...",
      error: "エラー",
      success: "成功",
      welcome: "ようこそ",
      profile: "プロファイル"
    },
    dashboard: {
      title: "ダッシュボード概要",
      totalTasks: "総タスク数",
      completedTasks: "完了したタスク",
      pendingTasks: "保留中のタスク",
      revenue: "収益",
      performance: "パフォーマンススコア"
    },
    tasks: {
      title: "タスク管理",
      createTask: "新しいタスクを作成",
      assignTask: "タスクを割り当て",
      dueDate: "期限",
      priority: "優先度",
      status: "ステータス",
      description: "説明"
    },
    surveys: {
      title: "パルス調査",
      createSurvey: "調査を作成",
      surveyTitle: "調査タイトル",
      questions: "質問",
      responses: "回答",
      analytics: "調査分析"
    }
  },

  ko: {
    common: {
      login: "로그인",
      logout: "로그아웃",
      dashboard: "대시보드",
      tasks: "작업",
      messages: "메시지",
      analytics: "분석",
      team: "팀",
      reports: "보고서",
      organization: "조직",
      settings: "설정",
      save: "저장",
      cancel: "취소",
      delete: "삭제",
      edit: "편집",
      create: "생성",
      search: "검색",
      loading: "로딩 중...",
      error: "오류",
      success: "성공",
      welcome: "환영합니다",
      profile: "프로필"
    },
    dashboard: {
      title: "대시보드 개요",
      totalTasks: "총 작업 수",
      completedTasks: "완료된 작업",
      pendingTasks: "대기 중인 작업",
      revenue: "수익",
      performance: "성과 점수"
    },
    tasks: {
      title: "작업 관리",
      createTask: "새 작업 생성",
      assignTask: "작업 할당",
      dueDate: "마감일",
      priority: "우선순위",
      status: "상태",
      description: "설명"
    },
    surveys: {
      title: "펄스 설문조사",
      createSurvey: "설문조사 생성",
      surveyTitle: "설문조사 제목",
      questions: "질문",
      responses: "응답",
      analytics: "설문조사 분석"
    }
  },

  ru: {
    common: {
      login: "Войти",
      logout: "Выйти",
      dashboard: "Панель управления",
      tasks: "Задачи",
      messages: "Сообщения",
      analytics: "Аналитика",
      team: "Команда",
      reports: "Отчеты",
      organization: "Организация",
      settings: "Настройки",
      save: "Сохранить",
      cancel: "Отмена",
      delete: "Удалить",
      edit: "Редактировать",
      create: "Создать",
      search: "Поиск",
      loading: "Загрузка...",
      error: "Ошибка",
      success: "Успех",
      welcome: "Добро пожаловать",
      profile: "Профиль"
    },
    dashboard: {
      title: "Обзор панели управления",
      totalTasks: "Всего задач",
      completedTasks: "Выполненные задачи",
      pendingTasks: "Ожидающие задачи",
      revenue: "Доход",
      performance: "Оценка производительности"
    },
    tasks: {
      title: "Управление задачами",
      createTask: "Создать новую задачу",
      assignTask: "Назначить задачу",
      dueDate: "Срок выполнения",
      priority: "Приоритет",
      status: "Статус",
      description: "Описание"
    },
    surveys: {
      title: "Пульс-опросы",
      createSurvey: "Создать опрос",
      surveyTitle: "Название опроса",
      questions: "Вопросы",
      responses: "Ответы",
      analytics: "Аналитика опросов"
    }
  },

  nl: {
    common: {
      login: "Inloggen",
      logout: "Uitloggen",
      dashboard: "Dashboard",
      tasks: "Taken",
      messages: "Berichten",
      analytics: "Analytics",
      team: "Team",
      reports: "Rapporten",
      organization: "Organisatie",
      settings: "Instellingen",
      save: "Opslaan",
      cancel: "Annuleren",
      delete: "Verwijderen",
      edit: "Bewerken",
      create: "Aanmaken",
      search: "Zoeken",
      loading: "Laden...",
      error: "Fout",
      success: "Succes",
      welcome: "Welkom",
      profile: "Profiel"
    },
    dashboard: {
      title: "Dashboard Overzicht",
      totalTasks: "Totaal Taken",
      completedTasks: "Voltooide Taken",
      pendingTasks: "Wachtende Taken",
      revenue: "Omzet",
      performance: "Prestatie Score"
    },
    tasks: {
      title: "Taakbeheer",
      createTask: "Nieuwe Taak Aanmaken",
      assignTask: "Taak Toewijzen",
      dueDate: "Vervaldatum",
      priority: "Prioriteit",
      status: "Status",
      description: "Beschrijving"
    },
    surveys: {
      title: "Pulse Enquêtes",
      createSurvey: "Enquête Aanmaken",
      surveyTitle: "Enquête Titel",
      questions: "Vragen",
      responses: "Antwoorden",
      analytics: "Enquête Analytics"
    }
  },

  pl: {
    common: {
      login: "Zaloguj się",
      logout: "Wyloguj się",
      dashboard: "Panel",
      tasks: "Zadania",
      messages: "Wiadomości",
      analytics: "Analityka",
      team: "Zespół",
      reports: "Raporty",
      organization: "Organizacja",
      settings: "Ustawienia",
      save: "Zapisz",
      cancel: "Anuluj",
      delete: "Usuń",
      edit: "Edytuj",
      create: "Utwórz",
      search: "Szukaj",
      loading: "Ładowanie...",
      error: "Błąd",
      success: "Sukces",
      welcome: "Witamy",
      profile: "Profil"
    },
    dashboard: {
      title: "Przegląd Panelu",
      totalTasks: "Wszystkie Zadania",
      completedTasks: "Ukończone Zadania",
      pendingTasks: "Oczekujące Zadania",
      revenue: "Przychody",
      performance: "Wynik Wydajności"
    },
    tasks: {
      title: "Zarządzanie Zadaniami",
      createTask: "Utwórz Nowe Zadanie",
      assignTask: "Przypisz Zadanie",
      dueDate: "Termin",
      priority: "Priorytet",
      status: "Status",
      description: "Opis"
    },
    surveys: {
      title: "Ankiety Pulse",
      createSurvey: "Utwórz Ankietę",
      surveyTitle: "Tytuł Ankiety",
      questions: "Pytania",
      responses: "Odpowiedzi",
      analytics: "Analityka Ankiet"
    }
  },

  tr: {
    common: {
      login: "Giriş Yap",
      logout: "Çıkış Yap",
      dashboard: "Panel",
      tasks: "Görevler",
      messages: "Mesajlar",
      analytics: "Analitik",
      team: "Takım",
      reports: "Raporlar",
      organization: "Organizasyon",
      settings: "Ayarlar",
      save: "Kaydet",
      cancel: "İptal",
      delete: "Sil",
      edit: "Düzenle",
      create: "Oluştur",
      search: "Ara",
      loading: "Yükleniyor...",
      error: "Hata",
      success: "Başarılı",
      welcome: "Hoş Geldiniz",
      profile: "Profil"
    },
    dashboard: {
      title: "Panel Genel Bakış",
      totalTasks: "Toplam Görevler",
      completedTasks: "Tamamlanan Görevler",
      pendingTasks: "Bekleyen Görevler",
      revenue: "Gelir",
      performance: "Performans Puanı"
    },
    tasks: {
      title: "Görev Yönetimi",
      createTask: "Yeni Görev Oluştur",
      assignTask: "Görev Ata",
      dueDate: "Son Tarih",
      priority: "Öncelik",
      status: "Durum",
      description: "Açıklama"
    },
    surveys: {
      title: "Nabız Anketleri",
      createSurvey: "Anket Oluştur",
      surveyTitle: "Anket Başlığı",
      questions: "Sorular",
      responses: "Yanıtlar",
      analytics: "Anket Analitiği"
    }
  },

  hi: {
    common: {
      login: "लॉग इन",
      logout: "लॉग आउट",
      dashboard: "डैशबोर्ड",
      tasks: "कार्य",
      messages: "संदेश",
      analytics: "विश्लेषण",
      team: "टीम",
      reports: "रिपोर्ट",
      organization: "संगठन",
      settings: "सेटिंग्स",
      save: "सेव करें",
      cancel: "रद्द करें",
      delete: "हटाएं",
      edit: "संपादित करें",
      create: "बनाएं",
      search: "खोजें",
      loading: "लोड हो रहा है...",
      error: "त्रुटि",
      success: "सफलता",
      welcome: "स्वागत है",
      profile: "प्रोफाइल"
    },
    dashboard: {
      title: "डैशबोर्ड अवलोकन",
      totalTasks: "कुल कार्य",
      completedTasks: "पूर्ण कार्य",
      pendingTasks: "लंबित कार्य",
      revenue: "राजस्व",
      performance: "प्रदर्शन स्कोर"
    },
    tasks: {
      title: "कार्य प्रबंधन",
      createTask: "नया कार्य बनाएं",
      assignTask: "कार्य सौंपें",
      dueDate: "नियत तारीख",
      priority: "प्राथमिकता",
      status: "स्थिति",
      description: "विवरण"
    },
    surveys: {
      title: "पल्स सर्वेक्षण",
      createSurvey: "सर्वेक्षण बनाएं",
      surveyTitle: "सर्वेक्षण शीर्षक",
      questions: "प्रश्न",
      responses: "उत्तर",
      analytics: "सर्वेक्षण विश्लेषण"
    }
  },

  th: {
    common: {
      login: "เข้าสู่ระบบ",
      logout: "ออกจากระบบ",
      dashboard: "แดชบอร์ด",
      tasks: "งาน",
      messages: "ข้อความ",
      analytics: "การวิเคราะห์",
      team: "ทีม",
      reports: "รายงาน",
      organization: "องค์กร",
      settings: "การตั้งค่า",
      save: "บันทึก",
      cancel: "ยกเลิก",
      delete: "ลบ",
      edit: "แก้ไข",
      create: "สร้าง",
      search: "ค้นหา",
      loading: "กำลังโหลด...",
      error: "ข้อผิดพลาด",
      success: "สำเร็จ",
      welcome: "ยินดีต้อนรับ",
      profile: "โปรไฟล์"
    },
    dashboard: {
      title: "ภาพรวมแดชบอร์ด",
      totalTasks: "งานทั้งหมด",
      completedTasks: "งานที่เสร็จสิ้น",
      pendingTasks: "งานที่รอดำเนินการ",
      revenue: "รายได้",
      performance: "คะแนนประสิทธิภาพ"
    },
    tasks: {
      title: "การจัดการงาน",
      createTask: "สร้างงานใหม่",
      assignTask: "มอบหมายงาน",
      dueDate: "วันที่ครบกำหนด",
      priority: "ความสำคัญ",
      status: "สถานะ",
      description: "รายละเอียด"
    },
    surveys: {
      title: "แบบสำรวจพัลส์",
      createSurvey: "สร้างแบบสำรวจ",
      surveyTitle: "ชื่อแบบสำรวจ",
      questions: "คำถาม",
      responses: "คำตอบ",
      analytics: "การวิเคราะห์แบบสำรวจ"
    }
  },

  vi: {
    common: {
      login: "Đăng nhập",
      logout: "Đăng xuất",
      dashboard: "Bảng điều khiển",
      tasks: "Nhiệm vụ",
      messages: "Tin nhắn",
      analytics: "Phân tích",
      team: "Đội",
      reports: "Báo cáo",
      organization: "Tổ chức",
      settings: "Cài đặt",
      save: "Lưu",
      cancel: "Hủy",
      delete: "Xóa",
      edit: "Chỉnh sửa",
      create: "Tạo",
      search: "Tìm kiếm",
      loading: "Đang tải...",
      error: "Lỗi",
      success: "Thành công",
      welcome: "Chào mừng",
      profile: "Hồ sơ"
    },
    dashboard: {
      title: "Tổng quan Bảng điều khiển",
      totalTasks: "Tổng Nhiệm vụ",
      completedTasks: "Nhiệm vụ Hoàn thành",
      pendingTasks: "Nhiệm vụ Chờ xử lý",
      revenue: "Doanh thu",
      performance: "Điểm Hiệu suất"
    },
    tasks: {
      title: "Quản lý Nhiệm vụ",
      createTask: "Tạo Nhiệm vụ Mới",
      assignTask: "Giao Nhiệm vụ",
      dueDate: "Hạn chót",
      priority: "Ưu tiên",
      status: "Trạng thái",
      description: "Mô tả"
    },
    surveys: {
      title: "Khảo sát Pulse",
      createSurvey: "Tạo Khảo sát",
      surveyTitle: "Tiêu đề Khảo sát",
      questions: "Câu hỏi",
      responses: "Phản hồi",
      analytics: "Phân tích Khảo sát"
    }
  },

  it: {
    common: {
      login: "Accedi",
      logout: "Esci",
      dashboard: "Dashboard",
      tasks: "Attività",
      messages: "Messaggi",
      analytics: "Analisi",
      team: "Team",
      reports: "Rapporti",
      organization: "Organizzazione",
      settings: "Impostazioni",
      save: "Salva",
      cancel: "Annulla",
      delete: "Elimina",
      edit: "Modifica",
      create: "Crea",
      search: "Cerca",
      loading: "Caricamento...",
      error: "Errore",
      success: "Successo",
      welcome: "Benvenuto",
      profile: "Profilo"
    },
    dashboard: {
      title: "Panoramica Dashboard",
      totalTasks: "Totale Attività",
      completedTasks: "Attività Completate",
      pendingTasks: "Attività in Sospeso",
      revenue: "Entrate",
      performance: "Punteggio Prestazioni"
    },
    tasks: {
      title: "Gestione Attività",
      createTask: "Crea Nuova Attività",
      assignTask: "Assegna Attività",
      dueDate: "Scadenza",
      priority: "Priorità",
      status: "Stato",
      description: "Descrizione"
    },
    surveys: {
      title: "Sondaggi Pulse",
      createSurvey: "Crea Sondaggio",
      surveyTitle: "Titolo Sondaggio",
      questions: "Domande",
      responses: "Risposte",
      analytics: "Analisi Sondaggi"
    }
  }
};

export const rtlLanguages = ['ar', 'he', 'fa', 'ur'];

export const supportedLanguages = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'zh', name: 'Chinese', nativeName: '中文' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska' },
  { code: 'no', name: 'Norwegian', nativeName: 'Norsk' },
  { code: 'da', name: 'Danish', nativeName: 'Dansk' }
];

// Translation helper function
export function getTranslation(
  language: string, 
  path: string, 
  fallback?: string
): string {
  const keys = path.split('.');
  let current: any = translations[language] || translations.en;
  
  for (const key of keys) {
    if (current && typeof current === 'object' && key in current) {
      current = current[key];
    } else {
      // Fallback to English if translation not found
      current = translations.en;
      for (const fallbackKey of keys) {
        if (current && typeof current === 'object' && fallbackKey in current) {
          current = current[fallbackKey];
        } else {
          return fallback || path;
        }
      }
      break;
    }
  }
  
  return typeof current === 'string' ? current : fallback || path;
}

// Detect browser language
export function detectBrowserLanguage(): string {
  if (typeof window === 'undefined') return 'en';
  
  const browserLang = navigator.language || navigator.languages?.[0] || 'en';
  const langCode = browserLang.split('-')[0];
  
  // Return supported language or default to English
  return supportedLanguages.find(lang => lang.code === langCode)?.code || 'en';
}