import type { Language } from "./types";

interface LocalizedAcademicOption {
  en: string;
  "zh-CN": string;
  "zh-TW": string;
  aliases?: readonly string[];
  abbreviation?: string;
  standalone?: boolean;
}

// The profile needs the qualification level, not a truncated PolyU award title.
// Discipline-specific wording such as "BEng (Hons) in Electrical Engineering"
// belongs in the major field and is deliberately collapsed to a bachelor level here.
const DEGREES: readonly LocalizedAcademicOption[] = [
  {
    en: "Bachelor's degree",
    "zh-CN": "学士学位",
    "zh-TW": "學士學位",
    aliases: [
      "Bachelor", "Undergraduate", "Bachelor of Arts", "Bachelor of Arts (Honours)",
      "Bachelor of Business Administration", "Bachelor of Business Administration (Honours)",
      "Bachelor of Engineering", "Bachelor of Engineering (Honours)", "Bachelor of Engineering with Honours",
      "Bachelor of Science", "Bachelor of Science (Honours)",
      "BA", "BA (Hons)", "BA(Hons)", "BBA", "BBA (Hons)", "BBA(Hons)",
      "BEng", "BEng (Hons)", "BEng(Hons)", "BSc", "BSc (Hons)", "BSc(Hons)",
      "本科", "本科生", "学士", "學士", "文学士", "文學士", "（荣誉）文学士", "（榮譽）文學士",
      "工商管理学士", "工商管理學士", "（荣誉）工商管理学士", "（榮譽）工商管理學士",
      "工学士", "工學士", "（荣誉）工学士", "（榮譽）工學士",
      "理学士", "理學士", "（荣誉）理学士", "（榮譽）理學士",
    ],
  },
  {
    en: "Master's degree",
    "zh-CN": "硕士学位",
    "zh-TW": "碩士學位",
    aliases: [
      "Master", "Postgraduate", "Master of Arts", "Master of Business Administration",
      "Master of Design", "Master of Engineering", "Master of Philosophy", "Master of Science",
      "MA", "MBA", "MDes", "MEng", "MPhil", "MSc", "研究生", "硕士", "碩士",
      "文学硕士", "文學碩士", "工商管理硕士", "工商管理碩士", "设计学硕士", "設計學碩士",
      "工学硕士", "工學碩士", "哲学硕士", "哲學碩士", "理学硕士", "理學碩士",
    ],
  },
  {
    en: "Doctoral degree",
    "zh-CN": "博士学位",
    "zh-TW": "博士學位",
    aliases: ["Doctor", "Doctorate", "Doctor of Philosophy", "PhD", "Ph.D.", "博士", "哲学博士", "哲學博士"],
  },
  { en: "Higher Diploma", "zh-CN": "高级文凭", "zh-TW": "高級文憑" },
  { en: "Associate Degree", "zh-CN": "副学士", "zh-TW": "副學士" },
] as const;

const FACULTIES: readonly LocalizedAcademicOption[] = [
  { en: "Faculty of Business", "zh-CN": "工商管理学院", "zh-TW": "工商管理學院", abbreviation: "FB", aliases: ["Business Faculty"] },
  { en: "Faculty of Computer and Mathematical Sciences", "zh-CN": "计算机及数学科学学院", "zh-TW": "計算機及數學科學學院", abbreviation: "FCMS" },
  { en: "Faculty of Construction and Environment", "zh-CN": "建设及环境学院", "zh-TW": "建設及環境學院", abbreviation: "FCE" },
  { en: "Faculty of Engineering", "zh-CN": "工程学院", "zh-TW": "工程學院", abbreviation: "FENG", aliases: ["Engineering Faculty"] },
  { en: "Faculty of Health and Social Sciences", "zh-CN": "医疗及社会科学院", "zh-TW": "醫療及社會科學院", abbreviation: "FHSS" },
  { en: "Faculty of Humanities", "zh-CN": "人文学院", "zh-TW": "人文學院", abbreviation: "FH" },
  { en: "Faculty of Science", "zh-CN": "理学院", "zh-TW": "理學院", abbreviation: "FS" },
  { en: "School of Design", "zh-CN": "设计学院", "zh-TW": "設計學院", abbreviation: "SD", standalone: true },
  { en: "School of Fashion and Textiles", "zh-CN": "时装及纺织学院", "zh-TW": "時裝及紡織學院", abbreviation: "SFT", standalone: true },
  { en: "School of Hotel and Tourism Management", "zh-CN": "酒店及旅游业管理学院", "zh-TW": "酒店及旅遊業管理學院", abbreviation: "SHTM", standalone: true },
] as const;

const DEPARTMENTS: readonly LocalizedAcademicOption[] = [
  { en: "Department of Logistics and Maritime Studies", "zh-CN": "物流及航运学系", "zh-TW": "物流及航運學系" },
  { en: "Department of Management and Marketing", "zh-CN": "管理及市场学系", "zh-TW": "管理及市場學系" },
  { en: "School of Accounting and Finance", "zh-CN": "会计及金融学院", "zh-TW": "會計及金融學院" },
  { en: "Department of Applied Mathematics", "zh-CN": "应用数学系", "zh-TW": "應用數學系" },
  { en: "Department of Computing", "zh-CN": "电子计算学系", "zh-TW": "電子計算學系" },
  { en: "Department of Data Science and Artificial Intelligence", "zh-CN": "数据科学及人工智能学系", "zh-TW": "數據科學及人工智能學系" },
  { en: "Department of Architecture", "zh-CN": "建筑学系", "zh-TW": "建築學系" },
  { en: "Department of Building Environment and Energy Engineering", "zh-CN": "建筑环境及能源工程学系", "zh-TW": "建築環境及能源工程學系" },
  { en: "Department of Construction Management and Intelligence", "zh-CN": "建设管理及智能学系", "zh-TW": "建設管理及智能學系" },
  { en: "Department of Civil and Environmental Engineering", "zh-CN": "土木及环境工程学系", "zh-TW": "土木及環境工程學系" },
  { en: "Department of Land Surveying and Geospatial Science", "zh-CN": "土地测量及地理空间科学系", "zh-TW": "土地測量及地理空間科學系" },
  { en: "Department of Aeronautical and Aviation Engineering", "zh-CN": "航空及民航工程学系", "zh-TW": "航空及民航工程學系" },
  { en: "Department of Biomedical Engineering", "zh-CN": "生物医学工程学系", "zh-TW": "生物醫學工程學系" },
  { en: "Department of Electrical and Electronic Engineering", "zh-CN": "电机及电子工程学系", "zh-TW": "電機及電子工程學系" },
  { en: "Department of Industrial and Systems Engineering", "zh-CN": "工业及系统工程学系", "zh-TW": "工業及系統工程學系" },
  { en: "Department of Mechanical Engineering", "zh-CN": "机械工程学系", "zh-TW": "機械工程學系" },
  { en: "Department of Applied Social Sciences", "zh-CN": "应用社会科学系", "zh-TW": "應用社會科學系" },
  { en: "Department of Health Technology and Informatics", "zh-CN": "医疗科技及资讯学系", "zh-TW": "醫療科技及資訊學系" },
  { en: "Department of Rehabilitation Sciences", "zh-CN": "康复治疗科学系", "zh-TW": "康復治療科學系" },
  { en: "School of Nursing", "zh-CN": "护理学院", "zh-TW": "護理學院" },
  { en: "School of Optometry", "zh-CN": "眼科视光学院", "zh-TW": "眼科視光學院" },
  { en: "Division of Artificial Intelligence and the Humanities", "zh-CN": "人工智能与人文科学学部", "zh-TW": "人工智能與人文科學學部" },
  { en: "Department of Chinese History and Culture", "zh-CN": "中国历史及文化学系", "zh-TW": "中國歷史及文化學系" },
  { en: "Department of English and Communication", "zh-CN": "英文及传意学系", "zh-TW": "英文及傳意學系" },
  { en: "Department of Language Science and Technology", "zh-CN": "语言科学及技术学系", "zh-TW": "語言科學及技術學系" },
  { en: "Department of Chemistry", "zh-CN": "化学系", "zh-TW": "化學系" },
  { en: "Department of Food Science and Nutrition", "zh-CN": "食品科学及营养学系", "zh-TW": "食品科學及營養學系" },
  { en: "Department of Life Sciences", "zh-CN": "生命科学系", "zh-TW": "生命科學系" },
  { en: "Department of Physics and Materials", "zh-CN": "物理及材料学系", "zh-TW": "物理及材料學系" },
  { en: "School of Design", "zh-CN": "设计学院", "zh-TW": "設計學院" },
  { en: "School of Fashion and Textiles", "zh-CN": "时装及纺织学院", "zh-TW": "時裝及紡織學院" },
  { en: "School of Hotel and Tourism Management", "zh-CN": "酒店及旅游业管理学院", "zh-TW": "酒店及旅遊業管理學院" },
] as const;

// Verified against PolyU's official glossary of faculties and academic units.
// Keep this separate from the localized display names so a changed translation
// cannot silently alter the canonical identifier used by the profile.
const DEPARTMENT_ABBREVIATIONS: Readonly<Record<string, string>> = {
  "Department of Logistics and Maritime Studies": "LMS",
  "Department of Management and Marketing": "MM",
  "School of Accounting and Finance": "AF",
  "Department of Applied Mathematics": "AMA",
  "Department of Computing": "COMP",
  "Department of Data Science and Artificial Intelligence": "DSAI",
  "Department of Architecture": "ARCH",
  "Department of Building Environment and Energy Engineering": "BEEE",
  "Department of Civil and Environmental Engineering": "CEE",
  "Department of Construction Management and Intelligence": "CMI",
  "Department of Land Surveying and Geospatial Science": "LSGS",
  "Department of Aeronautical and Aviation Engineering": "AAE",
  "Department of Biomedical Engineering": "BME",
  "Department of Electrical and Electronic Engineering": "EEE",
  "Department of Industrial and Systems Engineering": "ISE",
  "Department of Mechanical Engineering": "ME",
  "Department of Applied Social Sciences": "APSS",
  "Department of Health Technology and Informatics": "HTI",
  "Department of Rehabilitation Sciences": "RS",
  "School of Nursing": "SN",
  "School of Optometry": "SO",
  "Department of Chinese History and Culture": "CHC",
  "Department of English and Communication": "ENGL",
  "Department of Language Science and Technology": "LST",
  "Division of Artificial Intelligence and the Humanities": "AIH",
  "Department of Chemistry": "CHEM",
  "Department of Food Science and Nutrition": "FSN",
  "Department of Life Sciences": "LS",
  "Department of Physics and Materials": "PM",
  "School of Design": "SD",
  "School of Fashion and Textiles": "SFT",
  "School of Hotel and Tourism Management": "SHTM",
} as const;

const MAJORS: readonly LocalizedAcademicOption[] = [
  { en: "Aviation Management and Finance", "zh-CN": "航空管理及金融", "zh-TW": "航空管理及金融" },
  { en: "International Shipping and Transport Logistics", "zh-CN": "国际航运及物流管理", "zh-TW": "國際航運及物流管理" },
  { en: "Supply Chain Management and Analytics", "zh-CN": "供应链管理及分析", "zh-TW": "供應鏈管理及分析" },
  { en: "Global Business and Logistics", "zh-CN": "环球商业及物流", "zh-TW": "環球商業及物流" },
  { en: "Accountancy", "zh-CN": "会计学", "zh-TW": "會計學", aliases: ["Accounting"] },
  { en: "Accounting and Finance", "zh-CN": "会计及金融", "zh-TW": "會計及金融" },
  { en: "Digital Finance and Investment", "zh-CN": "数码金融及投资学", "zh-TW": "數碼金融及投資學" },
  { en: "Investment Science and Finance Analytics", "zh-CN": "投资科学及金融分析", "zh-TW": "投資科學及金融分析" },
  { en: "Management", "zh-CN": "管理学", "zh-TW": "管理學" },
  { en: "Marketing", "zh-CN": "市场学", "zh-TW": "市場學" },
  { en: "Applied Mathematics", "zh-CN": "应用数学", "zh-TW": "應用數學" },
  { en: "Quantitative Finance and FinTech", "zh-CN": "量化金融及金融科技", "zh-TW": "量化金融及金融科技" },
  { en: "Computer Science", "zh-CN": "计算机科学", "zh-TW": "計算機科學" },
  { en: "Enterprise Information Systems", "zh-CN": "企业信息管理", "zh-TW": "企業信息管理" },
  { en: "Data Science and Analytics", "zh-CN": "数据科学及分析", "zh-TW": "數據科學及分析" },
  { en: "Artificial Intelligence", "zh-CN": "人工智能", "zh-TW": "人工智能" },
  { en: "Artificial Intelligence with Financial Technology", "zh-CN": "人工智能兼金融科技", "zh-TW": "人工智能兼金融科技" },
  { en: "Architectural Studies", "zh-CN": "建筑学", "zh-TW": "建築學" },
  { en: "Building Sciences and Engineering", "zh-CN": "建筑科学及工程学", "zh-TW": "建築科學及工程學" },
  { en: "Building Engineering and Management", "zh-CN": "建筑工程及管理学", "zh-TW": "建築工程及管理學" },
  { en: "Civil Engineering", "zh-CN": "土木工程学", "zh-TW": "土木工程學" },
  { en: "Environmental Engineering and Sustainable Development", "zh-CN": "环境工程及可持续发展学", "zh-TW": "環境工程及可持續發展學" },
  { en: "Land Surveying and Geo-Informatics", "zh-CN": "土地测量及地理信息学", "zh-TW": "土地測量及地理資訊學" },
  { en: "Urban Informatics and Smart Cities", "zh-CN": "城市信息学及智慧城市", "zh-TW": "城市信息學及智慧城市" },
  { en: "Surveying", "zh-CN": "地产及建设测量学", "zh-TW": "地產及建設測量學" },
  { en: "Aeronautical Engineering", "zh-CN": "航空工程学", "zh-TW": "航空工程學" },
  { en: "Air Transport Engineering", "zh-CN": "民航工程学", "zh-TW": "民航工程學" },
  { en: "Biomedical Engineering", "zh-CN": "生物医学工程", "zh-TW": "生物醫學工程" },
  {
    en: "Electrical Engineering",
    "zh-CN": "电机工程学",
    "zh-TW": "電機工程學",
    aliases: ["电气工程", "電氣工程", "电机工程", "電機工程", "Electric Engineering"],
  },
  { en: "Transportation Systems Engineering", "zh-CN": "运输系统工程学", "zh-TW": "運輸系統工程學" },
  {
    en: "Electronic Systems and Internet-of-Things",
    "zh-CN": "电子系统及物联网",
    "zh-TW": "電子系統及物聯網",
    aliases: ["Internet-of-Things", "Internet of Things", "IoT"],
  },
  {
    en: "Artificial Intelligence and Information Engineering",
    "zh-CN": "人工智能及信息工程学",
    "zh-TW": "人工智能及資訊工程學",
  },
  {
    en: "Electronic and Information Engineering",
    "zh-CN": "电子及信息工程学",
    "zh-TW": "電子及資訊工程學",
    aliases: ["Electronic Engineering", "电子工程", "電子工程"],
  },
  { en: "Information Security", "zh-CN": "信息安全", "zh-TW": "資訊安全" },
  { en: "Intelligent Supply Chain", "zh-CN": "智能供应链", "zh-TW": "智能供應鏈" },
  { en: "Engineering Management with Data Analytics", "zh-CN": "工程管理兼数据分析", "zh-TW": "工程管理兼數據分析" },
  { en: "Aviation Operations and Systems", "zh-CN": "航空营运及系统学", "zh-TW": "航空營運及系統學" },
  { en: "Product Innovation with Marketing", "zh-CN": "产品创新兼市场学", "zh-TW": "產品創新兼市場學" },
  { en: "Smart Manufacturing", "zh-CN": "智能制造", "zh-TW": "智能製造" },
  { en: "Intelligent Robotics Engineering", "zh-CN": "智能机器人工程学", "zh-TW": "智能機器人工程學" },
  { en: "Mechanical Engineering", "zh-CN": "机械工程学", "zh-TW": "機械工程學" },
  { en: "Social Work", "zh-CN": "社会工作", "zh-TW": "社會工作" },
  { en: "Social Policy and Social Entrepreneurship", "zh-CN": "社会政策及社会创业", "zh-TW": "社會政策及社會創業" },
  { en: "Medical Laboratory Science", "zh-CN": "医疗化验科学", "zh-TW": "醫療化驗科學" },
  { en: "Radiography", "zh-CN": "放射学", "zh-TW": "放射學" },
  { en: "Physiotherapy", "zh-CN": "物理治疗学", "zh-TW": "物理治療學" },
  { en: "Occupational Therapy", "zh-CN": "职业治疗学", "zh-TW": "職業治療學" },
  { en: "Nursing", "zh-CN": "护理学", "zh-TW": "護理學" },
  { en: "Mental Health Nursing", "zh-CN": "精神健康护理学", "zh-TW": "精神健康護理學" },
  { en: "Optometry", "zh-CN": "眼科视光学", "zh-TW": "眼科視光學" },
  { en: "Speech Therapy", "zh-CN": "言语治疗", "zh-TW": "言語治療" },
  { en: "Sports Science and Technology", "zh-CN": "体育科技", "zh-TW": "體育科技" },
  { en: "Chinese History and Culture", "zh-CN": "中国历史及文化", "zh-TW": "中國歷史及文化" },
  { en: "English and Applied Linguistics", "zh-CN": "英文及应用语言学", "zh-TW": "英文及應用語言學" },
  { en: "Language Science and Technology", "zh-CN": "语言科学及技术", "zh-TW": "語言科學及技術" },
  { en: "Applied Biology with Biotechnology", "zh-CN": "应用生物兼生物科技", "zh-TW": "應用生物兼生物科技" },
  { en: "Chemical Technology", "zh-CN": "化学科技", "zh-TW": "化學科技" },
  { en: "Food Safety and Technology", "zh-CN": "食品科技与食物安全", "zh-TW": "食品科技與食物安全" },
  { en: "Human Nutrition and Health", "zh-CN": "人类营养学及健康", "zh-TW": "人類營養學及健康" },
  { en: "Physics", "zh-CN": "物理学", "zh-TW": "物理學" },
  { en: "Advertising Design", "zh-CN": "广告设计", "zh-TW": "廣告設計" },
  { en: "Environmental Design", "zh-CN": "环境设计", "zh-TW": "環境設計" },
  { en: "Immersive Media and Game Design", "zh-CN": "沉浸式媒体与游戏设计", "zh-TW": "沉浸式媒體與遊戲設計" },
  { en: "Information Design", "zh-CN": "信息设计", "zh-TW": "信息設計" },
  { en: "Interaction Design", "zh-CN": "交互设计", "zh-TW": "交互設計" },
  { en: "Interior Design", "zh-CN": "室内设计", "zh-TW": "室内設計" },
  { en: "Product Design", "zh-CN": "产品设计", "zh-TW": "產品設計" },
  { en: "Service Design", "zh-CN": "服务创新设计", "zh-TW": "服務創新設計" },
  { en: "Social Design", "zh-CN": "社会创新设计", "zh-TW": "社會創新設計" },
  { en: "Fashion Design", "zh-CN": "时装设计", "zh-TW": "時裝設計" },
  { en: "Knitwear Design", "zh-CN": "针织时装设计", "zh-TW": "針織時裝設計" },
  { en: "Contour Fashion and Activewear", "zh-CN": "内衣及运动服装", "zh-TW": "內衣及運動服裝" },
  { en: "Fashion Business", "zh-CN": "时装商务", "zh-TW": "時裝商務" },
  { en: "Fashion Innovation and Technology", "zh-CN": "时装创新及科技", "zh-TW": "時裝創新及科技" },
  { en: "Hotel Management", "zh-CN": "酒店管理", "zh-TW": "酒店管理" },
  { en: "Smart Tourism and Hospitality", "zh-CN": "智慧旅游及酒店产业", "zh-TW": "智慧旅遊及酒店產業" },
  { en: "Event and Experience Management", "zh-CN": "会展及体验管理", "zh-TW": "會展及體驗管理" },
] as const;

// Current codes come from PolyU's 2026/27 JUPAS programme requirements.
// The second code, where present, is the verified broad-entry scheme through
// which the same award can also be selected. Legacy awards without a current
// verified route remain selectable but deliberately receive no guessed code.
const MAJOR_PROGRAMME_CODES: Readonly<Record<string, readonly string[]>> = {
  "Aviation Management and Finance": ["JS3070", "JS3003"],
  "International Shipping and Transport Logistics": ["JS3070", "JS3003"],
  "Supply Chain Management and Analytics": ["JS3070", "JS3003"],
  "Global Business and Logistics": ["JS3070", "JS3003"],
  Accountancy: ["JS3060", "JS3003"],
  "Accounting and Finance": ["JS3060", "JS3003"],
  "Digital Finance and Investment": ["JS3060", "JS3003"],
  "Investment Science and Finance Analytics": ["JS3220", "JS3006"],
  Management: ["JS3080", "JS3003"],
  Marketing: ["JS3080", "JS3003"],
  "Applied Mathematics": ["JS3220", "JS3006"],
  "Quantitative Finance and FinTech": ["JS3220", "JS3006"],
  "Computer Science": ["JS3868", "JS3006"],
  "Enterprise Information Systems": ["JS3868", "JS3006"],
  "Data Science and Analytics": ["JS3223", "JS3006"],
  "Artificial Intelligence": ["JS3223", "JS3006"],
  "Artificial Intelligence with Financial Technology": ["JS3223", "JS3006"],
  "Architectural Studies": ["JS3214", "JS3004"],
  "Building Sciences and Engineering": ["JS3211", "JS3004"],
  "Building Engineering and Management": ["JS3791", "JS3004"],
  "Civil Engineering": ["JS3739", "JS3004"],
  "Environmental Engineering and Sustainable Development": ["JS3375", "JS3004"],
  "Land Surveying and Geo-Informatics": ["JS3130", "JS3004"],
  "Urban Informatics and Smart Cities": ["JS3130", "JS3004"],
  Surveying: ["JS3789", "JS3004"],
  "Aeronautical Engineering": ["JS3140", "JS3005"],
  "Air Transport Engineering": ["JS3140", "JS3005"],
  "Biomedical Engineering": ["JS3150", "JS3005"],
  "Electrical Engineering": ["JS3170", "JS3005"],
  "Transportation Systems Engineering": ["JS3170", "JS3005"],
  "Electronic Systems and Internet-of-Things": ["JS3180", "JS3005"],
  "Artificial Intelligence and Information Engineering": ["JS3180", "JS3005"],
  "Information Security": ["JS3180", "JS3005"],
  "Intelligent Supply Chain": ["JS3237", "JS3005"],
  "Engineering Management with Data Analytics": ["JS3237", "JS3005"],
  "Aviation Operations and Systems": ["JS3237", "JS3005"],
  "Product Innovation with Marketing": ["JS3236", "JS3005"],
  "Smart Manufacturing": ["JS3236", "JS3005"],
  "Intelligent Robotics Engineering": ["JS3741", "JS3005"],
  "Mechanical Engineering": ["JS3741", "JS3005"],
  "Social Work": ["JS3250"],
  "Social Policy and Social Entrepreneurship": ["JS3250"],
  "Medical Laboratory Science": ["JS3478"],
  Radiography: ["JS3612"],
  Physiotherapy: ["JS3636"],
  "Occupational Therapy": ["JS3624"],
  Nursing: ["JS3648"],
  "Mental Health Nursing": ["JS3337"],
  Optometry: ["JS3290"],
  "Speech Therapy": ["JS3242", "JS3007"],
  "Sports Science and Technology": ["JS3160", "JS3005"],
  "Chinese History and Culture": ["JS3320", "JS3007"],
  "English and Applied Linguistics": ["JS3240", "JS3007"],
  "Language Science and Technology": ["JS3243", "JS3007"],
  "Applied Biology with Biotechnology": ["JS3011", "JS3008"],
  "Chemical Technology": ["JS3011", "JS3008"],
  "Food Safety and Technology": ["JS3255", "JS3008"],
  "Human Nutrition and Health": ["JS3255", "JS3008"],
  Physics: ["JS3030", "JS3008"],
  "Advertising Design": ["JS3569"],
  "Environmental Design": ["JS3569"],
  "Immersive Media and Game Design": ["JS3569"],
  "Information Design": ["JS3569"],
  "Interaction Design": ["JS3569"],
  "Interior Design": ["JS3569"],
  "Product Design": ["JS3569"],
  "Service Design": ["JS3569"],
  "Social Design": ["JS3569"],
  "Fashion Design": ["JS3050"],
  "Knitwear Design": ["JS3050"],
  "Contour Fashion and Activewear": ["JS3050"],
  "Fashion Business": ["JS3050"],
  "Fashion Innovation and Technology": ["JS3050"],
  "Hotel Management": ["JS3310"],
  "Smart Tourism and Hospitality": ["JS3310"],
  "Event and Experience Management": ["JS3310"],
} as const;

const DEPARTMENT_MAJORS: Readonly<Record<string, readonly string[]>> = {
  "Department of Logistics and Maritime Studies": [
    "Aviation Management and Finance",
    "International Shipping and Transport Logistics",
    "Supply Chain Management and Analytics",
    "Global Business and Logistics",
  ],
  "Department of Management and Marketing": ["Management", "Marketing"],
  "School of Accounting and Finance": ["Accountancy", "Accounting and Finance", "Digital Finance and Investment"],
  "Department of Applied Mathematics": ["Applied Mathematics", "Investment Science and Finance Analytics", "Quantitative Finance and FinTech"],
  "Department of Computing": ["Computer Science", "Enterprise Information Systems"],
  "Department of Data Science and Artificial Intelligence": [
    "Data Science and Analytics",
    "Artificial Intelligence",
    "Artificial Intelligence with Financial Technology",
  ],
  "Department of Architecture": ["Architectural Studies"],
  "Department of Building Environment and Energy Engineering": ["Building Sciences and Engineering"],
  "Department of Construction Management and Intelligence": ["Building Engineering and Management"],
  "Department of Civil and Environmental Engineering": ["Civil Engineering", "Environmental Engineering and Sustainable Development"],
  "Department of Land Surveying and Geospatial Science": ["Land Surveying and Geo-Informatics", "Urban Informatics and Smart Cities", "Surveying"],
  "Department of Aeronautical and Aviation Engineering": ["Aeronautical Engineering", "Air Transport Engineering"],
  "Department of Biomedical Engineering": ["Biomedical Engineering", "Sports Science and Technology"],
  "Department of Electrical and Electronic Engineering": [
    "Electrical Engineering",
    "Transportation Systems Engineering",
    "Electronic Systems and Internet-of-Things",
    "Artificial Intelligence and Information Engineering",
    "Electronic and Information Engineering",
    "Information Security",
  ],
  "Department of Industrial and Systems Engineering": [
    "Intelligent Supply Chain",
    "Engineering Management with Data Analytics",
    "Aviation Operations and Systems",
    "Product Innovation with Marketing",
    "Smart Manufacturing",
  ],
  "Department of Mechanical Engineering": ["Intelligent Robotics Engineering", "Mechanical Engineering"],
  "Department of Applied Social Sciences": ["Social Work", "Social Policy and Social Entrepreneurship"],
  "Department of Health Technology and Informatics": ["Medical Laboratory Science", "Radiography"],
  "Department of Rehabilitation Sciences": ["Physiotherapy", "Occupational Therapy"],
  "School of Nursing": ["Nursing", "Mental Health Nursing"],
  "School of Optometry": ["Optometry"],
  "Division of Artificial Intelligence and the Humanities": [],
  "Department of Chinese History and Culture": ["Chinese History and Culture"],
  "Department of English and Communication": ["English and Applied Linguistics"],
  "Department of Language Science and Technology": ["Language Science and Technology", "Speech Therapy"],
  "Department of Chemistry": ["Chemical Technology"],
  "Department of Food Science and Nutrition": ["Food Safety and Technology", "Human Nutrition and Health"],
  "Department of Life Sciences": ["Applied Biology with Biotechnology"],
  "Department of Physics and Materials": ["Physics"],
  "School of Design": [
    "Advertising Design",
    "Environmental Design",
    "Immersive Media and Game Design",
    "Information Design",
    "Interaction Design",
    "Interior Design",
    "Product Design",
    "Service Design",
    "Social Design",
  ],
  "School of Fashion and Textiles": [
    "Fashion Design",
    "Knitwear Design",
    "Contour Fashion and Activewear",
    "Fashion Business",
    "Fashion Innovation and Technology",
  ],
  "School of Hotel and Tourism Management": ["Hotel Management", "Smart Tourism and Hospitality", "Event and Experience Management"],
} as const;

const FACULTY_DEPARTMENTS: Readonly<Record<string, readonly string[]>> = {
  "Faculty of Business": [
    "Department of Logistics and Maritime Studies",
    "Department of Management and Marketing",
    "School of Accounting and Finance",
  ],
  "Faculty of Computer and Mathematical Sciences": [
    "Department of Applied Mathematics",
    "Department of Computing",
    "Department of Data Science and Artificial Intelligence",
  ],
  "Faculty of Construction and Environment": [
    "Department of Architecture",
    "Department of Building Environment and Energy Engineering",
    "Department of Civil and Environmental Engineering",
    "Department of Construction Management and Intelligence",
    "Department of Land Surveying and Geospatial Science",
  ],
  "Faculty of Engineering": [
    "Department of Aeronautical and Aviation Engineering",
    "Department of Biomedical Engineering",
    "Department of Electrical and Electronic Engineering",
    "Department of Industrial and Systems Engineering",
    "Department of Mechanical Engineering",
  ],
  "Faculty of Health and Social Sciences": [
    "Department of Applied Social Sciences",
    "Department of Health Technology and Informatics",
    "Department of Rehabilitation Sciences",
    "School of Nursing",
    "School of Optometry",
  ],
  "Faculty of Humanities": [
    "Department of Chinese History and Culture",
    "Department of English and Communication",
    "Department of Language Science and Technology",
    "Division of Artificial Intelligence and the Humanities",
  ],
  "Faculty of Science": [
    "Department of Chemistry",
    "Department of Food Science and Nutrition",
    "Department of Life Sciences",
    "Department of Physics and Materials",
  ],
  "School of Design": ["School of Design"],
  "School of Fashion and Textiles": ["School of Fashion and Textiles"],
  "School of Hotel and Tourism Management": ["School of Hotel and Tourism Management"],
} as const;

export interface PolyuFacultyOption {
  value: string;
  label: string;
  abbreviation: string;
  standalone: boolean;
}

export interface PolyuAcademicUnitOption {
  value: string;
  label: string;
  abbreviation: string;
}

export interface PolyuMajorOption {
  value: string;
  label: string;
  programmeCodes: readonly string[];
}

export const POLYU_ACADEMIC_CATALOG_SOURCES = {
  academicUnits: "https://www.polyu.edu.hk/web/glossary/en/terms_relating_to_structure_and_organization_post/faculties_and_academic_departments/index.html",
  undergraduateProgrammes: "https://www.polyu.edu.hk/study/ug/programmes/programme-z",
  jupasProgrammeRequirements: "https://www.polyu.edu.hk/study/ug/admissions/jupas/jupas-scheme-programme-requirements",
  entryYear: 2026,
} as const;

function localize(options: readonly LocalizedAcademicOption[], language: Language): string[] {
  return options.map((option) => option[language]);
}

function normalizeAcademicName(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/&/g, " and ")
    .replace(/the hong kong polytechnic university/g, " ")
    .replace(/\b(?:department|school|faculty|division|college)\s+of\s+/g, " ")
    .replace(/\b(?:department|school|faculty|division|college)\b/g, " ")
    .replace(/(?:学系|學系|学院|學院|学部|學部)$/u, "")
    .replace(/[^a-z0-9\p{Script=Han}]+/gu, "")
    .trim();
}

function stripTrailingAcademicMetadata(value: string): string {
  return value
    .replace(
      /\s*(?:[;,|]|[-–—])\s*(?:(?:cumulative\s+)?gpa|cgpa|grade\s+point\s+average|平均绩点|平均績點|绩点|績點)\s*[:：]?\s*.*$/iu,
      "",
    )
    .trim();
}

function findAcademicOption(
  options: readonly LocalizedAcademicOption[],
  value: string,
): LocalizedAcademicOption | undefined {
  const normalized = normalizeAcademicName(value);
  if (!normalized) return undefined;
  return options.find((option) => (
    [option.en, option["zh-CN"], option["zh-TW"], option.abbreviation || "", ...(option.aliases || [])]
      .some((candidate) => normalizeAcademicName(candidate) === normalized)
  ));
}

const SIMPLIFIED_HINTS = /[电气学系院数据计应术设发环体业实习项语毕]/g;
const TRADITIONAL_HINTS = /[電氣學系院數據計應術設發環體業實習項語畢與]/g;

export function detectAcademicLanguage(value: string, fallback: Language = "en"): Language {
  const text = value.normalize("NFKC");
  if (!/[\p{Script=Han}]/u.test(text)) return /[A-Za-z]/.test(text) ? "en" : fallback;
  const simplified = text.match(SIMPLIFIED_HINTS)?.length || 0;
  const traditional = text.match(TRADITIONAL_HINTS)?.length || 0;
  if (traditional > simplified) return "zh-TW";
  if (simplified > traditional) return "zh-CN";
  return fallback === "en" ? "zh-CN" : fallback;
}

export function academicOptionLanguage(value: string, fallback: Language): Language {
  if (!value.trim()) return fallback;
  for (const language of ["en", "zh-CN", "zh-TW"] as const) {
    if ([...DEGREES, ...FACULTIES, ...DEPARTMENTS, ...MAJORS].some((option) => option[language] === value.trim())) return language;
  }
  return detectAcademicLanguage(value, fallback);
}

export function canonicalizePolyuDegree(value: string, language: Language): string {
  const cleaned = value.replace(/\s+/g, " ").trim();
  const academicValue = stripTrailingAcademicMetadata(cleaned);
  const exact = findAcademicOption(DEGREES, academicValue);
  if (exact) return exact[language];

  const normalized = normalizeAcademicName(academicValue);
  const prefixed = DEGREES.find((option) => (
    [option.en, option["zh-CN"], option["zh-TW"], ...(option.aliases || [])]
      .some((candidate) => normalized.startsWith(normalizeAcademicName(candidate)))
  ));
  return prefixed?.[language] || cleaned;
}

export function polyuDegreeOptions(language: Language): string[] {
  return localize(DEGREES, language);
}

export function canonicalizePolyuDepartment(value: string, language: Language): string {
  const cleaned = value.replace(/\s+/g, " ").trim();
  const academicValue = stripTrailingAcademicMetadata(cleaned);
  return findAcademicOption(DEPARTMENTS, academicValue)?.[language] || cleaned;
}

export function canonicalizePolyuFaculty(value: string, language: Language): string {
  const cleaned = value.replace(/\s+/g, " ").trim();
  const academicValue = stripTrailingAcademicMetadata(cleaned);
  return findAcademicOption(FACULTIES, academicValue)?.[language] || cleaned;
}

export function canonicalizePolyuMajor(value: string, language: Language): string {
  const cleaned = value.replace(/\s+/g, " ").trim();
  const academicValue = stripTrailingAcademicMetadata(cleaned);
  return findAcademicOption(MAJORS, academicValue)?.[language] || cleaned;
}

export function polyuDepartmentOptions(language: Language): string[] {
  return localize(DEPARTMENTS, language);
}

export function polyuFacultyOptions(language: Language): PolyuFacultyOption[] {
  return FACULTIES.map((option) => ({
    value: option[language],
    label: `${option[language]} · ${option.abbreviation || ""}`,
    abbreviation: option.abbreviation || "",
    standalone: Boolean(option.standalone),
  }));
}

export function polyuDepartmentOptionsForFaculty(faculty: string, language: Language): string[] {
  return polyuDepartmentSelectOptionsForFaculty(faculty, language).map((option) => option.value);
}

export function polyuDepartmentSelectOptionsForFaculty(
  faculty: string,
  language: Language,
): PolyuAcademicUnitOption[] {
  const facultyOption = findAcademicOption(FACULTIES, faculty);
  if (!facultyOption) return [];
  const allowed = new Set(FACULTY_DEPARTMENTS[facultyOption.en] || []);
  return DEPARTMENTS.filter((option) => allowed.has(option.en)).map((option) => {
    const abbreviation = DEPARTMENT_ABBREVIATIONS[option.en] || "";
    return {
      value: option[language],
      label: abbreviation ? `${option[language]} · ${abbreviation}` : option[language],
      abbreviation,
    };
  });
}

export function polyuFacultyForDepartment(department: string, language: Language): string {
  const departmentOption = findAcademicOption(DEPARTMENTS, department);
  if (!departmentOption) return "";
  const facultyName = Object.entries(FACULTY_DEPARTMENTS)
    .find(([, departments]) => departments.includes(departmentOption.en))?.[0];
  if (!facultyName) return "";
  return findAcademicOption(FACULTIES, facultyName)?.[language] || "";
}

export function polyuDepartmentBelongsToFaculty(department: string, faculty: string): boolean {
  const departmentOption = findAcademicOption(DEPARTMENTS, department);
  const facultyOption = findAcademicOption(FACULTIES, faculty);
  if (!departmentOption || !facultyOption) return false;
  return (FACULTY_DEPARTMENTS[facultyOption.en] || []).includes(departmentOption.en);
}

export function polyuFacultyIsStandalone(faculty: string): boolean {
  return Boolean(findAcademicOption(FACULTIES, faculty)?.standalone);
}

export function polyuMajorOptions(language: Language): string[] {
  return localize(MAJORS, language);
}

export function polyuMajorOptionsForDepartment(department: string, language: Language): string[] {
  return polyuMajorSelectOptionsForDepartment(department, language).map((option) => option.value);
}

export function polyuMajorSelectOptionsForDepartment(
  department: string,
  language: Language,
): PolyuMajorOption[] {
  const departmentOption = findAcademicOption(DEPARTMENTS, department);
  if (!departmentOption) return [];
  const allowed = new Set(DEPARTMENT_MAJORS[departmentOption.en] || []);
  return MAJORS.filter((option) => allowed.has(option.en)).map((option) => {
    const programmeCodes = MAJOR_PROGRAMME_CODES[option.en] || [];
    return {
      value: option[language],
      label: programmeCodes.length
        ? `${option[language]} · ${programmeCodes.join(" / ")}`
        : option[language],
      programmeCodes,
    };
  });
}

export function polyuDepartmentForMajor(major: string, language: Language): string {
  const majorOption = findAcademicOption(MAJORS, major);
  if (!majorOption) return "";
  const departmentName = Object.entries(DEPARTMENT_MAJORS)
    .find(([, majors]) => majors.includes(majorOption.en))?.[0];
  if (!departmentName) return "";
  return findAcademicOption(DEPARTMENTS, departmentName)?.[language] || "";
}

export function polyuMajorBelongsToDepartment(major: string, department: string): boolean {
  const majorOption = findAcademicOption(MAJORS, major);
  const departmentOption = findAcademicOption(DEPARTMENTS, department);
  if (!majorOption || !departmentOption) return false;
  return (DEPARTMENT_MAJORS[departmentOption.en] || []).includes(majorOption.en);
}
