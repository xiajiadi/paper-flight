export const galleryProjects = [
    {
        id: 'petallesson',
        title: '杏序',
        tile: 0, tip: '一节课，从一个问题开始。',
        url: 'https://github.com/xiajiadi/petal-lesson',
        description: '输入教学目标，上传教材，\n把一堂课拆成提问、活动和练习。\n试讲后可以只改其中一个环节，\n再导出可编辑的 Word 教案。',
        techStack: ['react', 'typescript', 'vitejs', 'css3'],
    },
    {
        id: 'verilecture',
        title: '课溯',
        tile: 1, tip: '点笔记，能听到当时的原声。',
        url: 'https://github.com/xiajiadi/verilecture-v3',
        description: '导入课堂录音，在本地转写。\n复习时点开一条重点，\n就能跳回老师讲解的那一刻，\n对照原声核实笔记。',
        techStack: ['tauri', 'rust', 'react', 'typescript'],
    },
    {
        id: 'sign-language',
        title: '手语星球',
        tile: 2, tip: '试着用手语比个数字！',
        url: 'https://github.com/xiajiadi/sign-language-digit-recognition',
        description: '跟着图鉴学习数字手语，\n对着镜头比出 0 到 10 的手势，\n实时查看识别结果。还能用盲测\n比较五种模型的表现。',
        techStack: ['python', 'react', 'typescript', 'vitejs'],
    },
    {
        id: 'ai-diagrams',
        title: 'AI 绘图',
        tile: 3, tip: '说句话，画张流程图。',
        url: 'https://github.com/xiajiadi/next-ai-draw-io',
        description: '用一句话描述流程，\n让 AI 在 draw.io 里画出草图。\n继续对话就能调整节点和连线，\n也可以直接拖动图形修改。',
        techStack: ['nextjs', 'react', 'tailwindcss', 'electron'],
    },
    {
        id: 'campus', title: '二里半', tile: 4, tip: '我把校园搬进了三维世界！',
        url: 'https://github.com/xiajiadi/hunnu-campus-3d-assets',
        description: '沿着麓山路，重新认识二里半。\n这份三维档案收录了 34 栋建筑，\n每栋都有独立的建模工程，\n可以放大看屋檐和门廊的细节。',
        stackTitle: '建模与归档',
        techStack: ['blender', 'markdown', 'git', 'github'],
    },
    {
        id: 'switchboard', title: '智能体控制台', tile: 5, tip: '来给智能体分配任务！',
        url: 'https://github.com/xiajiadi/agent-switchboard',
        description: '在面板上切换 Codex 模型，\n调整推理强度和角色分工。\n每次保存前都能预览改动，\n不用手动编辑配置文件。',
        techStack: ['python', 'nodejs', 'javascript', 'toml'],
    },
    {
        id: 'literacy', title: '信息素养', tile: 6, tip: '一起查查答案的出处。',
        url: 'https://github.com/xiajiadi/ai-information-literacy-skill',
        description: '同一句检索式换个匹配方式，\n结果为什么会差上千条？\n把检索步骤和证据逐项记下，\n让每个答案都能回到原站核实。',
        techStack: ['python', 'chrome', 'markdown', 'github'],
    },
    {
        id: 'psynova', title: '校园心育', tile: 7, tip: '这是给师生用的心育平台。',
        url: 'https://github.com/xiajiadi/StudentMentalHealthAI',
        description: '在 PsyNova 里，学生完成测评，\n班主任查看获授权的班级进度，\n心理教师复核需要关注的情况。\n每个角色都有自己的工作区。',
        techStack: ['vuejs', 'typescript', 'vitejs', 'css3'],
    },
    {
        id: 'film', title: '代码放映室', tile: 8, tip: '这里有三部用代码拍的短片！',
        url: 'https://github.com/xiajiadi/programmatic-video',
        description: '一架会弹星星的琴，一封来自\n明天的回执，一段课堂录音。\n跟着分镜走进三部短片，\n看看代码如何变成画面。',
        techStack: ['javascript', 'webgl', 'cplusplus', 'python'],
    },
    {
        id: 'flavour', title: '风味实验室', tile: 9, tip: '数据也能描述味道吗？',
        url: 'https://github.com/xiajiadi/mathorcup-beer-flavor',
        description: '一杯啤酒的风味能用数据描述吗？\n从样本出发，比较模型预测和\n感官评价，跟着竞赛论文与示例，\n一步步复现两轮实验。',
        techStack: ['python', 'numpy', 'pandas', 'scikitlearn'],
    },
    {
        id: 'rag', title: '智慧树练习助手', tile: 10, tip: '看看答案在教材哪一页。',
        url: 'https://github.com/xiajiadi/zhihuishu-rag-assistant',
        description: '把教材按章节切分，\n从练习题查回相关段落。\n每道题都可查看依据，区分教材\n原文和模型补充的知识。',
        techStack: ['python', 'playwright', 'windows11', 'json'],
    },
    {
        id: 'downloads', title: '文件去哪了', tile: 11, tip: '下载的文件去哪儿了？',
        url: 'https://github.com/xiajiadi/chatgpt-web-download-bugs',
        description: '网页明明显示文件已经生成，\n为什么点击后却下载不了？\n两份独立调查用截图和复现记录，\n追踪文件名编码与附件加载问题。',
        stackTitle: '问题记录与归档',
        techStack: ['markdown', 'git', 'github', 'html5'],
    },
];

export const logoPath = name => `/textures/gallery/tech/${name}.svg`;
export const galleryLogos = [...new Set(galleryProjects.flatMap(project => project.techStack))].map(logoPath);
export const galleryArt = '/textures/gallery/posters.webp';
