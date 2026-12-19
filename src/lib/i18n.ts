import { ThinkingLevel } from './models';

export type Locale = 'en' | 'ar' | 'fr';
export type ThemePreference = 'light' | 'dark' | 'system';
export type ReadingSize = 'comfortable' | 'compact';

export interface CopyDictionary {
  brand: string;
  navGroups: {
    core: string;
    studios: string;
    build: string;
    automation: string;
    operations: string;
  };
  nav: {
    chat: string;
    design: string;
    brands: string;
    account: string;
    models: string;
    prompts: string;
    agents: string;
    benchmark: string;
    image: string;
    video: string;
    audio: string;
    documents: string;
    presentations: string;
    whiteboard: string;
    websites: string;
    skills: string;
    library: string;
    support: string;
    admin: string;
    knowledge: string;
    code: string;
    github: string;
    apihub: string;
    workflows: string;
    ecosystem: string;
    usage: string;
    settings: string;
  };
  sidebar: {
    newChat: string;
    searchPlaceholder: string;
    noMatches: string;
    emptyHistory: string;
    collapse: string;
    expand: string;
    closeMenu: string;
    openMenu: string;
    groups: {
      today: string;
      yesterday: string;
      week: string;
      earlier: string;
    };
    deleteChat: string;
    renameChat: string;
    saveName: string;
    cancel: string;
    languageSwitch: string;
    themeToDark: string;
    themeToLight: string;
  };
  chat: {
    emptyTitle: string;
    emptySubtitle: string;
    starterHeading: string;
    composerPlaceholder: string;
    send: string;
    stop: string;
    attach: string;
    removeAttachment: string;
    modelLabel: string;
    thinkingLabel: string;
    inspectorOpen: string;
    inspectorClose: string;
    inspectorTitle: string;
    systemInstructionLabel: string;
    systemInstructionHint: string;
    systemInstructionPlaceholder: string;
    sessionDetails: string;
    messagesCount: string;
    charactersCount: string;
    copy: string;
    copied: string;
    retry: string;
    regenerate: string;
    userLabel: string;
    enterHint: string;
    fileLimitError: string;
    thinkingLevels: Record<ThinkingLevel, { label: string; hint: string }>;
    keyNoticeTitle: string;
    keyNoticeBody: string;
    working: string;
  };
  models: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    filters: {
      all: string;
      general: string;
      reasoning: string;
      fast: string;
    };
    columns: {
      model: string;
      focus: string;
      context: string;
      speed: string;
      defaultLevel: string;
    };
    focusLabels: {
      general: string;
      reasoning: string;
      fast: string;
    };
    detail: {
      overview: string;
      bestFor: string;
      capabilities: string;
      images: string;
      systemInstructions: string;
      supportedLevels: string;
      supported: string;
      useInNewChat: string;
      setAsDefault: string;
      currentDefault: string;
    };
    emptyResults: string;
  };
  prompts: {
    title: string;
    subtitle: string;
    newPrompt: string;
    searchPlaceholder: string;
    categories: {
      all: string;
      writing: string;
      engineering: string;
      analysis: string;
      localization: string;
    };
    editor: {
      titleLabel: string;
      categoryLabel: string;
      modelLabel: string;
      descriptionLabel: string;
      systemLabel: string;
      starterLabel: string;
      save: string;
      saved: string;
      duplicate: string;
      delete: string;
      confirmDelete: string;
      cancel: string;
      useInChat: string;
      emptySelection: string;
    };
    untitledPrompt: string;
    noMatches: string;
  };
  settings: {
    title: string;
    subtitle: string;
    sections: {
      appearance: string;
      language: string;
      defaults: string;
      data: string;
    };
    appearance: {
      themeLabel: string;
      themeHint: string;
      light: string;
      dark: string;
      system: string;
      readingSizeLabel: string;
      readingSizeHint: string;
      comfortable: string;
      compact: string;
    };
    language: {
      displayLanguage: string;
      displayLanguageHint: string;
      english: string;
      arabic: string;
      french: string;
      rtlNote: string;
    };
    defaults: {
      defaultModel: string;
      defaultModelHint: string;
      defaultThinking: string;
      defaultThinkingHint: string;
      enterToSend: string;
      enterToSendHint: string;
      on: string;
      off: string;
    };
    data: {
      exportTitle: string;
      exportHint: string;
      exportAction: string;
      exported: string;
      clearTitle: string;
      clearHint: string;
      clearAction: string;
      clearConfirmText: string;
      clearConfirmButton: string;
      cancel: string;
      clearedNotice: string;
      resetSamplesTitle: string;
      resetSamplesHint: string;
      resetSamplesAction: string;
      samplesRestored: string;
      storageNote: string;
    };
  };
}

export const COPY: Record<Locale, CopyDictionary> = {
  en: {
    brand: 'LUMORA',
    navGroups: {
      core: 'Core',
      studios: 'Media Studios',
      build: 'Knowledge & Code',
      automation: 'Integrations',
      operations: 'Operations',
    },
    nav: {
      chat: 'Workspace',
      design: 'Design Studio',
      brands: 'Brand Kits',
      account: 'Account',
      models: 'Models & Providers',
      prompts: 'Prompts',
      agents: 'Agents',
      benchmark: 'Benchmark Lab',
      image: 'Image Studio',
      video: 'Video Studio',
      audio: 'Audio Studio',
      documents: 'Documents',
      presentations: 'Presentations',
      whiteboard: 'Whiteboard',
      websites: 'Websites',
      skills: 'Skills',
      library: 'Media Library',
      support: 'Help & Support',
      admin: 'Administration',
      knowledge: 'Knowledge & Memory',
      code: 'Code & Sandbox',
      github: 'GitHub',
      apihub: 'API Hub',
      workflows: 'Workflows',
      ecosystem: 'Ecosystem',
      usage: 'Usage & Billing',
      settings: 'Settings',
    },
    sidebar: {
      newChat: 'New chat',
      searchPlaceholder: 'Search conversations',
      noMatches: 'No matching conversations.',
      emptyHistory: 'Saved conversations will appear here.',
      collapse: 'Hide sidebar',
      expand: 'Show sidebar',
      closeMenu: 'Close navigation',
      openMenu: 'Open navigation',
      groups: {
        today: 'Today',
        yesterday: 'Yesterday',
        week: 'Previous 7 days',
        earlier: 'Earlier',
      },
      deleteChat: 'Delete conversation',
      renameChat: 'Rename conversation',
      saveName: 'Save',
      cancel: 'Cancel',
      languageSwitch: 'العربية',
      themeToDark: 'Dark mode',
      themeToLight: 'Light mode',
    },
    chat: {
      emptyTitle: 'Start a working session',
      emptySubtitle: 'Ask a question, paste a draft for editing, attach files, or invoke a specialized agent with project memory.',
      starterHeading: 'Quick starting points',
      composerPlaceholder: 'Write a message…',
      send: 'Send',
      stop: 'Stop',
      attach: 'Attach file',
      removeAttachment: 'Remove attachment',
      modelLabel: 'Model',
      thinkingLabel: 'Reasoning',
      inspectorOpen: 'Session settings',
      inspectorClose: 'Close panel',
      inspectorTitle: 'Session settings',
      systemInstructionLabel: 'System instructions',
      systemInstructionHint:
        'Guides tone, format, or constraints for every reply in this conversation.',
      systemInstructionPlaceholder:
        'For example: Respond concisely. Use clear headings and avoid filler language.',
      sessionDetails: 'Conversation summary',
      messagesCount: 'Messages',
      charactersCount: 'Characters',
      copy: 'Copy',
      copied: 'Copied',
      retry: 'Try again',
      regenerate: 'Regenerate',
      userLabel: 'You',
      enterHint: 'Press Enter to send · Shift+Enter for a new line',
      fileLimitError: 'Files must be images or text documents under 4 MB.',
      thinkingLevels: {
        minimal: { label: 'Minimal', hint: 'Quickest response' },
        low: { label: 'Low', hint: 'Light reasoning' },
        medium: { label: 'Medium', hint: 'Balanced depth' },
        high: { label: 'High', hint: 'Thorough analysis' },
      },
      keyNoticeTitle: 'Live model endpoint not connected',
      keyNoticeBody:
        'Add GEMINI_API_KEY in Settings > Secrets to receive live streamed replies. You can browse saved conversations, models, and prompts in the meantime.',
      working: 'Drafting response…',
    },
    models: {
      title: 'Models & Providers',
      subtitle: 'Compare connected language and media models, discover external provider catalogs, and register custom gateways.',
      searchPlaceholder: 'Filter by name or use case',
      filters: {
        all: 'All',
        general: 'General',
        reasoning: 'Reasoning',
        fast: 'Fast',
      },
      columns: {
        model: 'Model',
        focus: 'Focus',
        context: 'Context window',
        speed: 'Response pace',
        defaultLevel: 'Default depth',
      },
      focusLabels: {
        general: 'General',
        reasoning: 'Reasoning',
        fast: 'Fast',
      },
      detail: {
        overview: 'Overview',
        bestFor: 'Suited for',
        capabilities: 'Capabilities',
        images: 'Image input',
        systemInstructions: 'System instructions',
        supportedLevels: 'Reasoning levels',
        supported: 'Supported',
        useInNewChat: 'Start chat with model',
        setAsDefault: 'Set as default',
        currentDefault: 'Default model',
      },
      emptyResults: 'No models match the current filter.',
    },
    prompts: {
      title: 'Prompts',
      subtitle: 'Reusable system instructions and starting templates for recurring work.',
      newPrompt: 'New prompt',
      searchPlaceholder: 'Search prompts',
      categories: {
        all: 'All',
        writing: 'Writing',
        engineering: 'Engineering',
        analysis: 'Analysis',
        localization: 'Localization',
      },
      editor: {
        titleLabel: 'Title',
        categoryLabel: 'Category',
        modelLabel: 'Suggested model',
        descriptionLabel: 'Short note',
        systemLabel: 'System instructions',
        starterLabel: 'Optional starter message',
        save: 'Save changes',
        saved: 'Saved',
        duplicate: 'Duplicate',
        delete: 'Delete',
        confirmDelete: 'Confirm delete',
        cancel: 'Cancel',
        useInChat: 'Use in new chat',
        emptySelection: 'Select a prompt from the list or create a new one.',
      },
      untitledPrompt: 'Untitled prompt',
      noMatches: 'No prompts match your search.',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Adjust appearance, reading comfort, language, team profile, and workspace backups.',
      sections: {
        appearance: 'Appearance',
        language: 'Language',
        defaults: 'Defaults',
        data: 'Local data & backups',
      },
      appearance: {
        themeLabel: 'Theme',
        themeHint: 'Light is tuned for bright daytime work. Dark reduces glare in low light.',
        light: 'Light',
        dark: 'Dark',
        system: 'System',
        readingSizeLabel: 'Reading text size',
        readingSizeHint: 'Applies to message prose inside the conversation canvas.',
        comfortable: 'Comfortable (15px)',
        compact: 'Compact (14px)',
      },
      language: {
        displayLanguage: 'Interface language',
        displayLanguageHint: 'Switches navigation, layout direction, and typography together.',
        english: 'English (LTR)',
        arabic: 'العربية (RTL)',
        french: 'Français (LTR)',
        rtlNote: 'Arabic uses IBM Plex Sans Arabic with native right-to-left alignment.',
      },
      defaults: {
        defaultModel: 'Default model',
        defaultModelHint: 'Pre-selected when opening a new conversation.',
        defaultThinking: 'Default reasoning depth',
        defaultThinkingHint: 'Automatically adjusted if a chosen model has a narrower range.',
        enterToSend: 'Send with Enter',
        enterToSendHint: 'When off, use Ctrl+Enter or Cmd+Enter to send a message.',
        on: 'Enabled',
        off: 'Disabled',
      },
      data: {
        exportTitle: 'Export workspace',
        exportHint: 'Download saved conversations and prompts as a single JSON file.',
        exportAction: 'Export JSON',
        exported: 'Export downloaded',
        clearTitle: 'Clear conversation history',
        clearHint: 'Removes all saved conversations from this browser. Prompts remain intact.',
        clearAction: 'Clear history',
        clearConfirmText: 'This permanently deletes local conversations on this device.',
        clearConfirmButton: 'Delete all conversations',
        cancel: 'Cancel',
        clearedNotice: 'Conversation history cleared.',
        resetSamplesTitle: 'Restore sample examples',
        resetSamplesHint: 'Adds back the initial English and Arabic sample conversations.',
        resetSamplesAction: 'Restore examples',
        samplesRestored: 'Sample conversations restored.',
        storageNote: 'Conversations, prompts, and preferences are stored locally in your browser without exposing secrets.',
      },
    },
  },
  ar: {
    brand: 'LUMORA',
    navGroups: {
      core: 'الأساسية',
      studios: 'استوديوهات الوسائط',
      build: 'المعرفة والبرمجة',
      automation: 'التكامل والأتمتة',
      operations: 'الإدارة والتكلفة',
    },
    nav: {
      chat: 'مساحة العمل',
      design: 'استوديو التصميم',
      brands: 'هويات العلامات',
      account: 'الحساب',
      models: 'النماذج والمزوّدون',
      prompts: 'مكتبة التوجيهات',
      agents: 'الوكلاء',
      benchmark: 'مختبر المقارنة',
      image: 'استوديو الصور',
      video: 'استوديو الفيديو',
      audio: 'استوديو الصوت',
      documents: 'المستندات',
      presentations: 'العروض التقديمية',
      whiteboard: 'السبورة البيضاء',
      websites: 'المواقع الإلكترونية',
      skills: 'المهارات',
      library: 'مكتبة الوسائط',
      support: 'المساعدة والدعم',
      admin: 'الإدارة',
      knowledge: 'المعرفة والذاكرة',
      code: 'المحرر والبيئة المعزولة',
      github: 'GitHub',
      apihub: 'مركز API',
      workflows: 'سير العمل',
      ecosystem: 'المتجر والإضافات',
      usage: 'الاستهلاك والفوترة',
      settings: 'الإعدادات',
    },
    sidebar: {
      newChat: 'محادثة جديدة',
      searchPlaceholder: 'ابحث في المحادثات',
      noMatches: 'لا توجد محادثات مطابقة.',
      emptyHistory: 'ستظهر محادثاتك المحفوظة هنا.',
      collapse: 'إخفاء الشريط الجانبي',
      expand: 'إظهار الشريط الجانبي',
      closeMenu: 'إغلاق القائمة',
      openMenu: 'فتح القائمة',
      groups: {
        today: 'اليوم',
        yesterday: 'أمس',
        week: 'آخر 7 أيام',
        earlier: 'سابقاً',
      },
      deleteChat: 'حذف المحادثة',
      renameChat: 'إعادة تسمية المحادثة',
      saveName: 'حفظ',
      cancel: 'إلغاء',
      languageSwitch: 'Français',
      themeToDark: 'المظهر الداكن',
      themeToLight: 'المظهر الفاتح',
    },
    chat: {
      emptyTitle: 'ابدأ جلسة عمل جديدة',
      emptySubtitle: 'اطرح سؤالاً، أو الصق مسودة لتحريرها، أو أرفق ملفات أو استعن بوكيل متخصّص.',
      starterHeading: 'نماذج للبداية',
      composerPlaceholder: 'اكتب رسالتك هنا…',
      send: 'إرسال',
      stop: 'إيقاف',
      attach: 'إرفاق ملف',
      removeAttachment: 'إزالة المرفق',
      modelLabel: 'النموذج',
      thinkingLabel: 'عمق التفكير',
      inspectorOpen: 'إعدادات الجلسة',
      inspectorClose: 'إغلاق اللوحة',
      inspectorTitle: 'إعدادات الجلسة',
      systemInstructionLabel: 'تعليمات النظام',
      systemInstructionHint:
        'توجّه الأسلوب أو التنسيق أو القيود في كل رد داخل هذه المحادثة.',
      systemInstructionPlaceholder:
        'مثال: قدّم إجابات مختصرة وواضحة بعناوين مرتّبة، وتجنّب الحشو.',
      sessionDetails: 'ملخص المحادثة',
      messagesCount: 'الرسائل',
      charactersCount: 'الأحرف',
      copy: 'نسخ',
      copied: 'تم النسخ',
      retry: 'إعادة المحاولة',
      regenerate: 'إعادة التوليد',
      userLabel: 'أنت',
      enterHint: 'Enter للإرسال · Shift+Enter لسطر جديد',
      fileLimitError: 'يجب أن تكون الملفات صوراً أو نصوصاً بحجم أقل من 4 ميجابايت.',
      thinkingLevels: {
        minimal: { label: 'أدنى', hint: 'أسرع استجابة' },
        low: { label: 'منخفض', hint: 'تحليل خفيف' },
        medium: { label: 'متوسط', hint: 'توازن مناسب' },
        high: { label: 'عالٍ', hint: 'تحليل متعمّق' },
      },
      keyNoticeTitle: 'الاتصال المباشر بالنماذج غير مفعّل',
      keyNoticeBody:
        'أضف GEMINI_API_KEY في الإعدادات > الأسرار لاستقبال الردود المباشرة. يمكنك الآن تصفّح المحادثات والنماذج ومكتبة التوجيهات.',
      working: 'جارٍ إعداد الرد…',
    },
    models: {
      title: 'النماذج والمزوّدون',
      subtitle: 'قارن النماذج المتاحة واكتشف كتالوجات المزوّدين الخارجيين وأضف بوابات مخصّصة.',
      searchPlaceholder: 'ابحث باسم النموذج أو الاستخدام',
      filters: {
        all: 'الكل',
        general: 'عام',
        reasoning: 'تحليل متقدّم',
        fast: 'سريع',
      },
      columns: {
        model: 'النموذج',
        focus: 'التخصّص',
        context: 'سعة السياق',
        speed: 'وتيرة الرد',
        defaultLevel: 'العمق الافتراضي',
      },
      focusLabels: {
        general: 'عام',
        reasoning: 'تحليل',
        fast: 'سريع',
      },
      detail: {
        overview: 'نبذة',
        bestFor: 'مناسب لـ',
        capabilities: 'الإمكانات',
        images: 'إدخال الصور',
        systemInstructions: 'تعليمات النظام',
        supportedLevels: 'مستويات التفكير',
        supported: 'مدعوم',
        useInNewChat: 'بدء محادثة بهذا النموذج',
        setAsDefault: 'تعيين كافتراضي',
        currentDefault: 'النموذج الافتراضي',
      },
      emptyResults: 'لا توجد نماذج مطابقة للتصفية الحالية.',
    },
    prompts: {
      title: 'مكتبة التوجيهات',
      subtitle: 'تعليمات نظام وقوالب جاهزة لإعادة الاستخدام في مهامك المتكررة.',
      newPrompt: 'توجيه جديد',
      searchPlaceholder: 'ابحث في التوجيهات',
      categories: {
        all: 'الكل',
        writing: 'كتابة',
        engineering: 'برمجة',
        analysis: 'تحليل',
        localization: 'توطين ولغة',
      },
      editor: {
        titleLabel: 'العنوان',
        categoryLabel: 'التصنيف',
        modelLabel: 'النموذج المقترح',
        descriptionLabel: 'ملاحظة مختصرة',
        systemLabel: 'تعليمات النظام',
        starterLabel: 'رسالة بداية اختيارية',
        save: 'حفظ التعديلات',
        saved: 'تم الحفظ',
        duplicate: 'نسخ التوجيه',
        delete: 'حذف',
        confirmDelete: 'تأكيد الحذف',
        cancel: 'إلغاء',
        useInChat: 'استخدام في محادثة جديدة',
        emptySelection: 'اختر توجيهاً من القائمة أو أنشئ توجيهاً جديداً.',
      },
      untitledPrompt: 'توجيه بدون عنوان',
      noMatches: 'لا توجد توجيهات مطابقة لبحثك.',
    },
    settings: {
      title: 'الإعدادات',
      subtitle: 'اضبط المظهر ومقاس القراءة واللغة والنسخ الاحتياطية المحلية.',
      sections: {
        appearance: 'المظهر',
        language: 'اللغة',
        defaults: 'الخيارات الافتراضية',
        data: 'البيانات والنسخ الاحتياطي',
      },
      appearance: {
        themeLabel: 'السمة',
        themeHint: 'المظهر الفاتح مريح للعمل النهاري، والداكن يقلّل الإجهاد في الإضاءة المنخفضة.',
        light: 'فاتح',
        dark: 'داكن',
        system: 'حسب النظام',
        readingSizeLabel: 'حجم نص القراءة',
        readingSizeHint: 'يُطبّق على نصوص الرسائل داخل مساحة المحادثة.',
        comfortable: 'مريح (15px)',
        compact: 'مضغوط (14px)',
      },
      language: {
        displayLanguage: 'لغة الواجهة',
        displayLanguageHint: 'تغيّر النصوص واتجاه التخطيط والخطوط العربية واللاتينية معاً.',
        english: 'English (LTR)',
        arabic: 'العربية (RTL)',
        french: 'Français (LTR)',
        rtlNote: 'تستخدم العربية خط IBM Plex Sans Arabic مع محاذاة أصلية من اليمين إلى اليسار.',
      },
      defaults: {
        defaultModel: 'النموذج الافتراضي',
        defaultModelHint: 'يُختار تلقائياً عند فتح محادثة جديدة.',
        defaultThinking: 'عمق التفكير الافتراضي',
        defaultThinkingHint: 'يُضبط تلقائياً إذا كان النموذج يدعم نطاقاً مختلفاً.',
        enterToSend: 'الإرسال بمفتاح Enter',
        enterToSendHint: 'عند التعطيل، استخدم Ctrl+Enter أو Cmd+Enter لإرسال الرسالة.',
        on: 'مفعّل',
        off: 'معطّل',
      },
      data: {
        exportTitle: 'تصدير مساحة العمل',
        exportHint: 'تنزيل المحادثات والتوجيهات المحفوظة في ملف JSON واحد.',
        exportAction: 'تصدير JSON',
        exported: 'تم تنزيل الملف',
        clearTitle: 'مسح سجل المحادثات',
        clearHint: 'يحذف جميع المحادثات المحفوظة من هذا المتصفح مع الإبقاء على التوجيهات.',
        clearAction: 'مسح السجل',
        clearConfirmText: 'سيؤدي هذا إلى حذف المحادثات المحلية نهائياً من هذا الجهاز.',
        clearConfirmButton: 'حذف جميع المحادثات',
        cancel: 'إلغاء',
        clearedNotice: 'تم مسح سجل المحادثات.',
        resetSamplesTitle: 'استعادة الأمثلة الأولية',
        resetSamplesHint: 'يعيد إضافة المحادثتين التجريبيتين بالعربية والإنجليزية.',
        resetSamplesAction: 'استعادة الأمثلة',
        samplesRestored: 'تمت استعادة الأمثلة.',
        storageNote: 'تُحفظ البيانات محلياً في متصفحك دون تضمين أي مفاتيح سرّية.',
      },
    },
  },
  fr: {
    brand: 'LUMORA',
    navGroups: {
      core: 'Principal',
      studios: 'Studios média',
      build: 'Savoir & Code',
      automation: 'Intégrations',
      operations: 'Opérations',
    },
    nav: {
      chat: 'Espace de travail',
      design: 'Studio de design',
      brands: 'Kits de marque',
      account: 'Compte',
      models: 'Modèles & Fournisseurs',
      prompts: 'Prompts',
      agents: 'Agents',
      benchmark: 'Laboratoire Benchmark',
      image: 'Studio Image',
      video: 'Studio Vidéo',
      audio: 'Studio Audio',
      documents: 'Documents',
      presentations: 'Présentations',
      whiteboard: 'Tableau blanc',
      websites: 'Sites web',
      skills: 'Compétences',
      library: 'Médiathèque',
      support: 'Aide & Support',
      admin: 'Administration',
      knowledge: 'Mémoire & Savoir',
      code: 'Code & Sandbox',
      github: 'GitHub',
      apihub: 'API Hub',
      workflows: 'Flux de travail',
      ecosystem: 'Écosystème',
      usage: 'Usage & Facturation',
      settings: 'Paramètres',
    },
    sidebar: {
      newChat: 'Nouvelle discussion',
      searchPlaceholder: 'Rechercher',
      noMatches: 'Aucune conversation correspondante.',
      emptyHistory: 'Vos conversations enregistrées apparaîtront ici.',
      collapse: 'Masquer la barre latérale',
      expand: 'Afficher la barre latérale',
      closeMenu: 'Fermer le menu',
      openMenu: 'Ouvrir le menu',
      groups: {
        today: "Aujourd'hui",
        yesterday: 'Hier',
        week: '7 derniers jours',
        earlier: 'Plus tôt',
      },
      deleteChat: 'Supprimer',
      renameChat: 'Renommer',
      saveName: 'Enregistrer',
      cancel: 'Annuler',
      languageSwitch: 'English',
      themeToDark: 'Mode sombre',
      themeToLight: 'Mode clair',
    },
    chat: {
      emptyTitle: 'Démarrer une session',
      emptySubtitle: 'Posez une question, analysez un texte ou faites appel à un agent spécialisé.',
      starterHeading: 'Exemples rapides',
      composerPlaceholder: 'Écrivez un message…',
      send: 'Envoyer',
      stop: 'Arrêter',
      attach: 'Joindre un fichier',
      removeAttachment: 'Retirer la pièce jointe',
      modelLabel: 'Modèle',
      thinkingLabel: 'Raisonnement',
      inspectorOpen: 'Paramètres de session',
      inspectorClose: 'Fermer le panneau',
      inspectorTitle: 'Paramètres de session',
      systemInstructionLabel: 'Instructions système',
      systemInstructionHint: 'Oriente le ton, le format et les contraintes de chaque réponse.',
      systemInstructionPlaceholder: 'Ex. : Répondez de façon concise avec des titres clairs.',
      sessionDetails: 'Résumé de la session',
      messagesCount: 'Messages',
      charactersCount: 'Caractères',
      copy: 'Copier',
      copied: 'Copié',
      retry: 'Réessayer',
      regenerate: 'Régénérer',
      userLabel: 'Vous',
      enterHint: 'Entrée pour envoyer · Maj+Entrée pour une nouvelle ligne',
      fileLimitError: 'Images ou fichiers texte de moins de 4 Mo uniquement.',
      thinkingLevels: {
        minimal: { label: 'Minimal', hint: 'Réponse la plus rapide' },
        low: { label: 'Faible', hint: 'Analyse légère' },
        medium: { label: 'Moyen', hint: 'Profondeur équilibrée' },
        high: { label: 'Élevé', hint: 'Analyse approfondie' },
      },
      keyNoticeTitle: 'Point de terminaison distant non connecté',
      keyNoticeBody:
        'Ajoutez GEMINI_API_KEY dans Paramètres > Secrets pour recevoir des réponses en direct.',
      working: 'Rédaction en cours…',
    },
    models: {
      title: 'Modèles & Fournisseurs',
      subtitle: 'Comparez les modèles connectés, découvrez des catalogues externes et enregistrez vos passerelles.',
      searchPlaceholder: 'Filtrer par nom ou usage',
      filters: {
        all: 'Tous',
        general: 'Général',
        reasoning: 'Raisonnement',
        fast: 'Rapide',
      },
      columns: {
        model: 'Modèle',
        focus: 'Profil',
        context: 'Contexte',
        speed: 'Vitesse',
        defaultLevel: 'Profondeur',
      },
      focusLabels: {
        general: 'Général',
        reasoning: 'Raisonnement',
        fast: 'Rapide',
      },
      detail: {
        overview: 'Aperçu',
        bestFor: 'Adapté à',
        capabilities: 'Capacités',
        images: 'Entrée image',
        systemInstructions: 'Instructions système',
        supportedLevels: 'Niveaux de réflexion',
        supported: 'Pris en charge',
        useInNewChat: 'Démarrer avec ce modèle',
        setAsDefault: 'Définir par défaut',
        currentDefault: 'Modèle par défaut',
      },
      emptyResults: 'Aucun modèle ne correspond au filtre.',
    },
    prompts: {
      title: 'Prompts',
      subtitle: 'Instructions système réutilisables et modèles de départ.',
      newPrompt: 'Nouveau prompt',
      searchPlaceholder: 'Rechercher des prompts',
      categories: {
        all: 'Tous',
        writing: 'Rédaction',
        engineering: 'Ingénierie',
        analysis: 'Analyse',
        localization: 'Localisation',
      },
      editor: {
        titleLabel: 'Titre',
        categoryLabel: 'Catégorie',
        modelLabel: 'Modèle recommandé',
        descriptionLabel: 'Note courte',
        systemLabel: 'Instructions système',
        starterLabel: 'Message de départ optionnel',
        save: 'Enregistrer',
        saved: 'Enregistré',
        duplicate: 'Dupliquer',
        delete: 'Supprimer',
        confirmDelete: 'Confirmer',
        cancel: 'Annuler',
        useInChat: 'Utiliser dans un chat',
        emptySelection: 'Sélectionnez un prompt ou créez-en un nouveau.',
      },
      untitledPrompt: 'Prompt sans titre',
      noMatches: 'Aucun prompt correspondant.',
    },
    settings: {
      title: 'Paramètres',
      subtitle: 'Apparence, langue, valeurs par défaut et sauvegardes locales.',
      sections: {
        appearance: 'Apparence',
        language: 'Langue',
        defaults: 'Par défaut',
        data: 'Données & sauvegardes',
      },
      appearance: {
        themeLabel: 'Thème',
        themeHint: 'Le mode clair convient au jour, le mode sombre réduit la fatigue.',
        light: 'Clair',
        dark: 'Sombre',
        system: 'Système',
        readingSizeLabel: 'Taille du texte',
        readingSizeHint: 'Appliquée au contenu des messages.',
        comfortable: 'Confortable (15px)',
        compact: 'Compact (14px)',
      },
      language: {
        displayLanguage: "Langue de l'interface",
        displayLanguageHint: 'Change les libellés, la direction et la typographie.',
        english: 'English (LTR)',
        arabic: 'العربية (RTL)',
        french: 'Français (LTR)',
        rtlNote: "L'arabe utilise IBM Plex Sans Arabic avec alignement RTL natif.",
      },
      defaults: {
        defaultModel: 'Modèle par défaut',
        defaultModelHint: 'Sélectionné pour chaque nouvelle conversation.',
        defaultThinking: 'Profondeur par défaut',
        defaultThinkingHint: 'Ajustée automatiquement selon le modèle.',
        enterToSend: 'Envoyer avec Entrée',
        enterToSendHint: 'Sinon, utilisez Ctrl+Entrée ou Cmd+Entrée.',
        on: 'Activé',
        off: 'Désactivé',
      },
      data: {
        exportTitle: "Exporter l'espace",
        exportHint: 'Télécharge les conversations et prompts au format JSON.',
        exportAction: 'Exporter JSON',
        exported: 'Export téléchargé',
        clearTitle: "Effacer l'historique",
        clearHint: 'Supprime les conversations locales sans toucher aux prompts.',
        clearAction: 'Effacer',
        clearConfirmText: 'Cette action supprime définitivement les conversations locales.',
        clearConfirmButton: 'Tout supprimer',
        cancel: 'Annuler',
        clearedNotice: 'Historique effacé.',
        resetSamplesTitle: 'Restaurer les exemples',
        resetSamplesHint: 'Réintègre les conversations de démonstration initiales.',
        resetSamplesAction: 'Restaurer',
        samplesRestored: 'Exemples restaurés.',
        storageNote: 'Toutes les données sont enregistrées localement sans clés secrètes.',
      },
    },
  },
};
