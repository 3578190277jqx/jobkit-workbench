const REPO = '3578190277jqx/erp';
const BRANCH = 'feat/furniture-erp';
const SHA = '3e0514268ccfa5dbad3f74182e27eabaa3f11e6d';
const MAIN_SHA = '6840f103a38aafa1523b4206c424055895b28515';
const PR_URL = 'https://github.com/3578190277jqx/erp/pull/1';
const fileUrl = (path, sha = SHA) => `https://github.com/${REPO}/blob/${sha}/${path}`;

const evidenceSeed = [
  {
    id: 'E001', title: '中文家居业务模块与角色建模', module: '领域建模', type: '源码', status: 'proven', boundary: 'branch_only',
    path: 'erp/registry.py:26-73; erp/models.py:45-58', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: '静态阅读 registry.py 与 models.py，核对注册模块和 ROLES 常量', result: '已核实 22 个注册模块与 14 类角色；本次未启动服务',
    supports: '项目覆盖客户、量尺、设计、报价、订单、BOM、生产、采购、库存、配送、安装、售后、收付款与审计等业务域，并定义组织角色和数据范围。',
    limits: '不能证明已服务真实客户、已产生营收或已部署生产；模块存在不等于所有业务流程已端到端验证。',
    techIds: ['python','django','modeling'], updatedAt: '2026-11-28'
  },
  {
    id: 'E002', title: '订单生命周期状态约束', module: '核心流程', type: '源码 + 测试', status: 'proven', boundary: 'branch_only',
    path: 'erp/services/workflows.py:10-31,53-100; erp/tests/test_workflows.py:69-98', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: 'python manage.py test erp.tests.test_workflows', result: '仓库文档记载相关生命周期测试通过；本次未复跑',
    supports: '代码对客户到订单、BOM 到生产、配送到安装的状态转换设置约束。',
    limits: '不能证明生产环境容量、真实业务成功率或所有异常场景都已覆盖。',
    techIds: ['python','django','workflow'], updatedAt: '2026-11-28'
  },
  {
    id: 'E003', title: '行业计价与报价转订单快照', module: '报价与订单', type: '源码 + 测试', status: 'proven', boundary: 'branch_only',
    path: 'erp/services/pricing.py:18-36; erp/tests/test_v11_commerce.py:9-30', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: 'python manage.py test erp.tests.test_v11_commerce', result: '仓库文档记载测试通过；本次未复跑',
    supports: '实现投影、延米、数量、套餐、费用、税额、参考成本计算，并在报价转订单时保留快照。',
    limits: '参考成本不是实际成本核算；不能外推为完整财务系统或税务合规能力。',
    techIds: ['python','django','modeling'], updatedAt: '2026-11-28'
  },
  {
    id: 'E004', title: '改单重算与职责分离', module: '变更审批', type: '源码 + 测试', status: 'proven', boundary: 'branch_only',
    path: 'erp/services/workflows.py:103-137; erp/services/pricing.py:93-125', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: 'python manage.py test erp.tests.test_workflows.WorkflowTests.test_change_requires_other_approver_and_tracks_old_and_new', result: '仓库文档记载测试通过；本次未复跑',
    supports: '支持增减项、历史缺失快照处理、版本核对，以及申请人与最后编辑人不得自批。',
    limits: '不能证明任意历史合同都可完整还原，也不能替代正式审计或法务流程。',
    techIds: ['python','django','workflow','transaction'], updatedAt: '2026-11-28'
  },
  {
    id: 'E005', title: '事务、版本校验与库存防超卖', module: '库存与并发', type: '源码 + 测试', status: 'proven', boundary: 'branch_only',
    path: 'erp/services/common.py:44-62; erp/tests/test_postgres_concurrency.py:13-45', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: 'python manage.py test erp.tests.test_postgres_concurrency（需 PostgreSQL）', result: '仓库文档记载 PostgreSQL 双工单抢料测试通过；本次未复跑',
    supports: '使用条件更新、行锁、CAS 版本与整笔回滚降低库存重复扣减风险。',
    limits: '不能证明高并发容量、QPS、响应时间或生产级性能；SQLite 与 PostgreSQL 行为不同。',
    techIds: ['python','django','postgres','transaction'], techStatuses: {postgres:'test'}, updatedAt: '2026-11-28'
  },
  {
    id: 'E006', title: '组织角色与数据范围权限', module: '权限控制', type: '源码 + 测试', status: 'proven', boundary: 'branch_only',
    path: 'erp/permissions.py:94-139; erp/tests/test_views.py:34-50,85-94', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: 'python manage.py test erp.tests.test_views', result: '仓库文档记载权限相关测试通过；本次未复跑',
    supports: '实现 Session 登录、CSRF、角色及 own/org/tree 数据范围过滤，覆盖列表、详情、导出和动作隔离。',
    limits: '不能证明通过安全审计、等保或渗透测试；权限实现需要持续威胁建模。',
    techIds: ['django','security','modeling'], updatedAt: '2026-11-28'
  },
  {
    id: 'E007', title: '门厂交接与私有附件治理', module: '协同与附件', type: '源码 + 测试', status: 'proven', boundary: 'branch_only',
    path: 'erp/services/collaboration.py:24-104,149-165; erp/services/evidence.py:119-165,218-240', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: 'python manage.py test erp.tests.test_v11_evidence erp.tests.test_fifth_review', result: '仓库文档记载测试通过；本次未复跑',
    supports: '实现授权工厂、冻结快照、独立工厂订单、进度回传，以及附件格式、大小、哈希校验、停止共享与归档。',
    limits: '不能证明已下载副本可收回，也不能证明真实工厂已完成接入。',
    techIds: ['python','django','security','workflow'], updatedAt: '2026-11-28'
  },
  {
    id: 'E008', title: '审计事实差异可视化', module: '操作审计', type: '源码 + 测试', status: 'proven', boundary: 'branch_only',
    path: 'erp/audit_display.py:140-191,229-320; erp/tests/test_fourteenth_review.py:30-62', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: 'python manage.py test erp.tests.test_fourteenth_review', result: '仓库文档记载测试通过；本次未复跑',
    supports: '保留 JSON 前后差异，区分缺失、null 与未记录，对齐身份并生成中文阶段快照。',
    limits: '不能补造历史缺失字段，也不能把审计展示当作不可篡改的审计存储。',
    techIds: ['python','django','audit'], updatedAt: '2026-11-28'
  },
  {
    id: 'E009', title: '测试、迁移与 CI 验证记录', module: '工程验证', type: '文档 + CI', status: 'proven', boundary: 'branch_only',
    path: 'docs/VALIDATION.md:1-11; .github/workflows/ci.yml:7-61', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: 'GitHub Checks API；文档命令包含 check、makemigrations --check、collectstatic、test、check --deploy', result: '2026-11-28 查询 head SHA 的 10 个 check runs 均为 success；文档记载 295 个测试方法',
    supports: '仓库配置 Ubuntu/Windows × Python 3.12/3.13 与 PostgreSQL 检查，并保留迁移和部署配置检查。',
    limits: '文档计数与 CI 结果不等于本机复跑；不能证明生产 SLA 或真实用户规模。',
    techIds: ['python','testing','devops','postgres'], techStatuses: {testing:'test',devops:'config',postgres:'test'}, updatedAt: '2026-11-28'
  },
  {
    id: 'E010', title: 'Docker 与 Waitress 运行配置', module: '运行部署', type: '配置', status: 'pending', boundary: 'branch_only',
    path: 'Dockerfile:1-11; compose.yml:1-17; scripts/start.py:13-42', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: '静态核对 Dockerfile、Compose 与启动脚本；未执行 docker build', result: '未找到当前提交的容器构建成功记录，标记为待补充或验证',
    supports: '仓库提供 Python 3.13、Waitress、Compose 与演示启动配置。',
    limits: '不能证明镜像已成功构建、已部署或已在生产环境稳定运行。',
    techIds: ['docker','devops','python'], updatedAt: '2026-11-28'
  },
  {
    id: 'E011', title: 'Django 服务端渲染技术栈', module: '技术架构', type: '源码 + 配置', status: 'proven', boundary: 'branch_only',
    path: 'requirements.txt:1-6; config/settings.py:35-42; erp/templates/erp/base.html:9-12,50; erp/static/erp/app.js:4-47', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: '静态阅读依赖、数据库配置、模板与静态脚本', result: '已核实 Django 5.2.18、WhiteNoise、Waitress、SQLite 默认配置、Django 模板、原生 JavaScript 与本地 Tabler CSS',
    supports: '项目采用 Python/Django 服务端渲染，前端使用模板、原生 JavaScript 和 Tabler 样式。',
    limits: '不能表述为 Vue/React 项目；不能证明存在独立前后端分离架构。',
    techIds: ['python','django','javascript','tabler','sqlite'], updatedAt: '2026-11-28'
  },
  {
    id: 'E012', title: '首版业务边界与未实现项', module: '项目边界', type: '文档', status: 'proven', boundary: 'branch_only',
    path: 'README.md:225-231', branch: BRANCH, sha: SHA, pr: PR_URL,
    verification: '静态阅读开发分支 README 的首版边界', result: '已核实未实现法定总账、税务申报、电子发票、银行直连、板材套裁、MES 质检、设备集成等',
    supports: '明确项目是开发与工程实践作品，财务为业务收付款对账，生产为人工排程与平铺 BOM。',
    limits: '不能把未实现能力写入简历；边界会随代码变化，需要重新核实。',
    techIds: [], updatedAt: '2026-11-28'
  }
];

const techSeed = [
  { id:'python', name:'Python', category:'Python / 后端', erpStatus:'code', personalStatus:'待自评', evidenceIds:['E001','E002','E011'], notes:'Django 业务源码直接使用' },
  { id:'django', name:'Django', category:'Python / 后端', erpStatus:'code', personalStatus:'待自评', evidenceIds:['E006','E011'], notes:'实际属于 Python/Django 生态，并非 Java/Spring' },
  { id:'javascript', name:'原生 JavaScript', category:'Vue / React / 前端工程', erpStatus:'code', personalStatus:'待自评', evidenceIds:['E011'], notes:'模板交互与看板拖拽' },
  { id:'tabler', name:'Tabler CSS', category:'Vue / React / 前端工程', erpStatus:'code', personalStatus:'待自评', evidenceIds:['E011'], notes:'本地复用的 UI 样式，不代表自研组件库' },
  { id:'modeling', name:'Django 领域建模', category:'MySQL / Redis / 数据库', erpStatus:'code', personalStatus:'待自评', evidenceIds:['E001','E003'], notes:'模型、约束与业务关系' },
  { id:'sqlite', name:'SQLite', category:'MySQL / Redis / 数据库', erpStatus:'code', personalStatus:'待自评', evidenceIds:['E009','E011'], notes:'默认本地数据库' },
  { id:'postgres', name:'PostgreSQL', category:'MySQL / Redis / 数据库', erpStatus:'test', personalStatus:'待自评', evidenceIds:['E005','E009'], notes:'测试与 CI 覆盖，不代表生产使用' },
  { id:'transaction', name:'事务与并发控制', category:'Java / Spring 生态', erpStatus:'code', personalStatus:'待自评', evidenceIds:['E004','E005'], notes:'行锁、CAS、回滚' },
  { id:'workflow', name:'业务状态机', category:'Python / 后端', erpStatus:'code', personalStatus:'待自评', evidenceIds:['E002','E004'], notes:'订单与变更流程约束' },
  { id:'security', name:'权限与附件安全', category:'Docker / Linux / 部署', erpStatus:'code', personalStatus:'待自评', evidenceIds:['E006','E007'], notes:'数据范围、CSRF、附件校验' },
  { id:'audit', name:'审计与证据展示', category:'工程测试与 DevOps', erpStatus:'code', personalStatus:'待自评', evidenceIds:['E008'], notes:'差异展示与历史缺失处理' },
  { id:'testing', name:'Django 测试', category:'工程测试与 DevOps', erpStatus:'test', personalStatus:'待自评', evidenceIds:['E009'], notes:'TestCase、TransactionTestCase、迁移测试' },
  { id:'devops', name:'GitHub Actions', category:'工程测试与 DevOps', erpStatus:'config', personalStatus:'待自评', evidenceIds:['E009','E010'], notes:'CI 配置与公开 Checks' },
  { id:'docker', name:'Docker / Waitress', category:'Docker / Linux / 部署', erpStatus:'config', personalStatus:'待自评', evidenceIds:['E010'], notes:'仅有配置，构建与部署待验证' },
  { id:'java', name:'Java', category:'Java / Spring 生态', erpStatus:'none', personalStatus:'待自评', evidenceIds:[], notes:'ERP 仓库未发现 Java 代码' },
  { id:'spring', name:'Spring Boot', category:'Java / Spring 生态', erpStatus:'none', personalStatus:'待自评', evidenceIds:[], notes:'ERP 仓库未发现 Spring 代码' },
  { id:'vue', name:'Vue', category:'Vue / React / 前端工程', erpStatus:'none', personalStatus:'待自评', evidenceIds:[], notes:'ERP 仓库未发现 Vue 工程' },
  { id:'react', name:'React', category:'Vue / React / 前端工程', erpStatus:'none', personalStatus:'待自评', evidenceIds:[], notes:'ERP 仓库未发现 React 工程' },
  { id:'redis', name:'Redis', category:'MySQL / Redis / 数据库', erpStatus:'none', personalStatus:'待自评', evidenceIds:[], notes:'ERP 仓库未发现 Redis 使用证据' },
  { id:'langchain', name:'LangChain', category:'LangChain / LangGraph', erpStatus:'none', personalStatus:'待自评', evidenceIds:[], notes:'ERP 仓库未发现 LangChain' },
  { id:'langgraph', name:'LangGraph', category:'LangChain / LangGraph', erpStatus:'none', personalStatus:'待自评', evidenceIds:[], notes:'ERP 仓库未发现 LangGraph' },
  { id:'rag', name:'RAG / 向量检索', category:'RAG / 向量检索', erpStatus:'none', personalStatus:'待自评', evidenceIds:[], notes:'ERP 仓库未发现 RAG 或向量检索' },
  { id:'agent', name:'Agent / Tool Calling', category:'Agent / Tool Calling', erpStatus:'none', personalStatus:'待自评', evidenceIds:[], notes:'ERP 仓库未发现 Agent 工具调用' },
  { id:'llm', name:'模型 API 集成', category:'模型 API 集成', erpStatus:'none', personalStatus:'待自评', evidenceIds:[], notes:'ERP 仓库未发现大模型 API 集成' }
];

const questionSeed = [
  { id:'Q001', category:'ERP 项目深挖', title:'为什么当前 ERP 采用 Django 服务端渲染，而不是前后端分离？', reference:'可先说明仓库事实：Django 模板 + 原生 JavaScript + Tabler，业务逻辑集中在 Service 层。再讨论这是当前项目取舍，不代表所有场景最优；如果未来开放 API，需要补充 DRF 或独立服务、鉴权和版本管理。不要声称当前已有这些设计。', evidenceIds:['E011'], difficulty:'基础', tags:['架构','Django'] },
  { id:'Q002', category:'ERP 项目深挖', title:'订单状态机解决了什么问题？如何避免非法状态转换？', reference:'围绕 workflows.py 的转换约束回答：集中定义允许的状态与动作，在业务 Service 中校验，配合事务和测试覆盖关键路径。进一步说明异常、并发和权限仍需分别处理。', evidenceIds:['E002'], difficulty:'进阶', tags:['状态机','业务流程'] },
  { id:'Q003', category:'ERP 项目深挖', title:'报价转订单为什么要保留快照？', reference:'源报价后续可能变化，订单需要保留签约时的金额、明细和计价口径。快照避免源单修改污染历史订单，但也要处理历史缺失快照和审批核对，不能承诺任意历史都能完整还原。', evidenceIds:['E003','E004'], difficulty:'进阶', tags:['快照','数据一致性'] },
  { id:'Q004', category:'ERP 项目深挖', title:'库存防超卖是如何实现的？SQLite 和 PostgreSQL 有何差异？', reference:'代码使用条件更新、事务、版本校验，PostgreSQL 测试使用行锁处理双工单抢料。SQLite 的写锁和并发模型不同，不能把 PostgreSQL 测试结论直接等同于 SQLite 生产能力。', evidenceIds:['E005'], difficulty:'进阶', tags:['并发','事务','数据库'] },
  { id:'Q005', category:'ERP 项目深挖', title:'为什么多个角色的数据权限不能直接取并集？', reference:'不同角色和范围组合可能放大数据可见范围，必须结合组织成员关系、动作和资源归属进行服务端过滤。要用跨组织列表、详情、导出等测试证明隔离，而不是只隐藏前端按钮。', evidenceIds:['E006'], difficulty:'进阶', tags:['权限','安全'] },
  { id:'Q006', category:'ERP 项目深挖', title:'附件停止共享后，如何理解已下载副本的风险？', reference:'停止共享可以阻止后续通过系统访问，但无法收回已经下载的副本。回答应明确权限、哈希、归档和审计的作用，同时承认副本不可撤回这一边界。', evidenceIds:['E007'], difficulty:'基础', tags:['附件','安全边界'] },
  { id:'Q007', category:'ERP 项目深挖', title:'审计展示如何区分缺失、null 和未记录？', reference:'不能把字段缺失当作值被清空，也不能补造历史前值。代码保留原始 JSON，使用显式标记和上下文展示可比较与不可比较部分。', evidenceIds:['E008'], difficulty:'进阶', tags:['审计','数据证据'] },
  { id:'Q008', category:'ERP 项目深挖', title:'哪些功能尚未合并到 main？', reference:'以实时 GitHub 状态为准。2026-11-28 核实：PR #1 为 open、merged=false，head 为 feat/furniture-erp，main 仅保留项目引导 README。因此完整业务实现不能表述为 main 已上线。', evidenceIds:['E009','E012'], difficulty:'必考', tags:['Git','事实边界'] },
  { id:'Q009', category:'ERP 项目深挖', title:'你的具体贡献是什么？如何用证据证明？', reference:'不要泛泛说“负责整个项目”。选择 2–3 个模块，说明问题、设计取舍、代码位置、测试与验证结果，并明确团队或个人贡献边界。当前工作台将个人贡献保留为待补充字段。', evidenceIds:[], difficulty:'必考', tags:['个人贡献','STAR'] },
  { id:'Q010', category:'ERP 项目深挖', title:'项目目前有哪些技术不足？', reference:'可结合真实边界回答：无生产部署证据、Docker 构建待验证、移动端为响应式 Web、未实现完整财务与 MES、AI 能力尚未建设。进一步给出可执行改进和验证方式。', evidenceIds:['E010','E012'], difficulty:'进阶', tags:['复盘','边界'] },
  { id:'Q011', category:'Java 基础', title:'Java 中 ArrayList 和 LinkedList 的适用场景是什么？', reference:'ArrayList 随机访问快、尾部追加方便；LinkedList 在频繁中间插入删除时理论上有优势，但实际性能受对象分配和缓存影响。回答应结合场景与基准测试，而不是背结论。', evidenceIds:[], difficulty:'基础', tags:['Java','集合'] },
  { id:'Q012', category:'MySQL / Redis', title:'事务隔离级别如何影响并发读写？', reference:'从读未提交、读已提交、可重复读、串行化说明脏读、不可重复读和幻读。结合数据库实现与业务一致性需求选择，不要只背隔离级别名称。', evidenceIds:[], difficulty:'基础', tags:['MySQL','事务'] },
  { id:'Q013', category:'RAG', title:'如何评估一个 RAG 系统的回答质量？', reference:'分别评估检索与生成：召回率、命中率、上下文相关性、忠实度、答案正确性和延迟。建立带标准答案的测试集，区分检索失败与生成失败。', evidenceIds:[], difficulty:'进阶', tags:['RAG','评估'] },
  { id:'Q014', category:'AI Agent', title:'Tool Calling 中最需要防范哪些风险？', reference:'包括参数校验、最小权限、幂等、超时重试、提示注入、敏感信息泄露和人工确认。工具返回也应视为不可信数据，不能直接驱动高风险操作。', evidenceIds:[], difficulty:'进阶', tags:['Agent','安全'] }
];

const directionContent = {
  fullstack: {
    positioning: '软件工程本科 · 2027 届 · 中文全栈 / Python 后端方向求职者',
    intent: '求职方向：全栈开发工程师 / Python 后端开发工程师。目标城市：上海、杭州、南京、苏州、成都、重庆、广州、深圳、东莞。优先实习或应届初级岗位；正式岗位月薪底线 7K。',
    projectIntro: '家居 ERP 项目是覆盖客户、报价、订单、BOM、生产采购、库存、交付安装、售后与收付款的中文业务系统实践。当前完整实现位于 feat/furniture-erp 分支，PR #1 尚未合并到 main。[证据 E001]',
    highlights: '• 使用 Django 模板、原生 JavaScript 与 Tabler 构建中文业务界面。[证据 E011]\n• 在业务 Service 中实现订单状态约束、报价快照与变更审批。[证据 E002/E003/E004]\n• 使用事务、条件更新与 PostgreSQL 测试验证库存竞争场景。[证据 E005]\n• 建立组织角色、数据范围、附件校验与审计差异展示。[证据 E006/E007/E008]',
    techStack: 'Python · Django · Django ORM · 原生 JavaScript · Tabler · SQLite · PostgreSQL（测试） · Git · GitHub Actions · Django TestCase/TransactionTestCase',
    projectExperience: '家居 ERP 项目（开发分支，未合并 main）\n- 项目覆盖 22 个注册业务模块与 14 类组织角色。[证据 E001]\n- 参与/贡献范围：【待补充个人具体贡献，不得默认独立完成】\n- 重点实践：状态机、报价快照、职责分离、事务与库存竞争、数据权限、审计证据展示。\n- 验证：仓库文档记载 295 个测试方法，公开 CI Checks 已核实成功；本机复跑记录待补充。[证据 E009]',
    boss: '你好，我是软件工程专业 2027 届本科生，主要做 Python/Django 和中文业务系统。我的家居 ERP 项目包含订单、报价、库存与权限等模块，目前在开发分支，PR 还没合并到 main。看到贵岗位与业务系统开发比较匹配，想进一步了解实习或初级岗位的具体要求。',
    intro30: '你好，我是软件工程专业 2027 届本科生，主要做 Python 和 Django。最近在完善一个家居 ERP 项目，重点实践订单流程、数据权限和事务一致性。目前完整代码在开发分支，还没有合并到 main。我希望寻找全栈或 Python 后端方向的实习、初级岗位。',
    intro60: '你好，我是软件工程专业 2027 届本科生，主要做 Python/Django 和中文业务系统。我的家居 ERP 项目覆盖客户、报价、订单、库存、生产采购与审计等模块，项目中我重点需要补充和整理的是个人具体贡献。技术实践包括 Django Service 分层、业务状态约束、报价快照、事务与库存竞争测试，以及组织数据权限。当前完整实现位于 feat/furniture-erp 分支，PR #1 尚未合并到 main，我不会把它描述为已上线项目。我希望寻找全栈或 Python 后端方向的实习、初级岗位。',
    intro180: '你好，我是软件工程专业 2027 届本科生，求职方向是中文全栈和 Python 后端。我的主要项目是家居 ERP，当前完整实现位于开发分支，PR 还没有合并到 main。项目覆盖客户、报价、订单、BOM、库存、生产采购、交付安装、售后和收付款等业务域。技术栈是 Python、Django、模板、原生 JavaScript 和 Tabler，数据库默认 SQLite，并有 PostgreSQL 测试配置。项目中可以重点验证的实践包括业务状态机、报价转订单快照、变更审批中的职责分离、事务与库存竞争处理、组织数据范围权限，以及审计差异展示。我需要进一步补充的是个人贡献边界、本机复跑日志和部署验证。我的目标是找到能持续参与真实业务系统开发的全栈或后端岗位，通过实习或初级岗位提升工程交付能力。',
    projectPitch: '这个项目不是为了堆技术，而是把家居业务从客户到交付的流程串起来。我最想讲的是三个取舍：用 Django 服务端渲染保证业务页面快速交付；用快照和审批保证历史订单可追溯；用事务和测试处理库存竞争。当前它仍是开发分支项目，没有生产上线证据。'
  },
  ai: {
    positioning: '软件工程本科 · 2027 届 · AI 应用开发方向求职者（AI 项目证据待补充）',
    intent: '求职方向：AI 应用开发工程师 / AI Agent 应用开发工程师。目标城市：上海、杭州、南京、苏州、成都、重庆、广州、深圳、东莞。优先实习或应届初级岗位；正式岗位月薪底线 7K。',
    projectIntro: '家居 ERP 项目不是 AI 项目，仓库中未发现 RAG、Agent、Tool Calling 或大模型 API 集成代码。可迁移证据是 Python 后端、业务建模、权限、事务、测试与 CI 工程能力。[证据 E001–E012]',
    highlights: '• 可迁移的 Python/Django 业务开发与 Service 分层能力。[证据 E011]\n• 可迁移的事务、权限、审计与测试工程能力。[证据 E005/E006/E009]\n• AI 项目证据：待补充，禁止把 ERP 描述为 Agent 或 RAG 项目。\n• 学习计划：模型 API、RAG 评估、Tool Calling 安全与 Agent 工作流（待实践验证）。',
    techStack: '已有项目证据：Python · Django · 原生 JavaScript · SQLite · PostgreSQL（测试） · GitHub Actions。AI 能力待自评与项目验证：模型 API · RAG · LangChain/LangGraph · Agent/Tool Calling。',
    projectExperience: '家居 ERP 项目（非 AI 项目，开发分支未合并 main）\n- 可迁移工程能力：Python 后端、业务建模、事务、权限、测试与 CI。[证据 E001/E005/E006/E009/E011]\n- 个人具体贡献：【待补充】\n- AI 相关实现：仓库未发现 RAG、Agent 或大模型 API 代码，不得写成 AI 项目。\n- AI 项目补充计划：【待补充独立项目、仓库地址、评估集与验证结果】',
    boss: '你好，我是软件工程专业 2027 届本科生，正在往 AI 应用开发方向准备。我目前有一个 Python/Django 家居 ERP 项目，能证明业务后端、权限、事务和测试方面的工程基础，但它不是 AI 项目。我希望找 AI 应用或 Agent 方向的实习，在真实场景中继续补齐模型 API、RAG 和工具调用实践。',
    intro30: '你好，我是软件工程专业 2027 届本科生，正在转向 AI 应用开发。我有一个 Python/Django 家居 ERP 项目，主要积累业务建模、权限、事务和测试经验，但它不是 AI 项目。目前我在补充模型 API、RAG 与 Agent 工具调用实践，希望寻找 AI 应用实习。',
    intro60: '你好，我是软件工程专业 2027 届本科生，求职方向是 AI 应用开发。我的家居 ERP 项目不是 AI 项目，仓库里没有 RAG、Agent 或大模型集成；它可以证明我的 Python 后端、业务建模、权限、事务和测试基础。目前我正在把 AI 项目作为重点补充方向，计划完成模型 API 集成、RAG 评估与 Tool Calling 安全实践，并保留可验证的仓库和测试记录。我希望找到能参与真实 AI 应用落地的实习岗位。',
    intro180: '你好，我是软件工程专业 2027 届本科生，目标方向是 AI 应用开发。我先说明项目边界：家居 ERP 不是 AI 项目，当前仓库没有 RAG、Agent 或大模型 API 代码，完整实现也还在开发分支。这个项目能证明的是 Python/Django 后端开发、业务状态建模、事务与库存竞争处理、组织权限、审计展示和测试 CI 等工程能力。针对 AI 岗位，我正在补充独立的模型 API、RAG 与 Agent 工具调用项目，重点会保留评估集、失败案例、延迟与成本记录，而不是只做演示界面。我目前最需要的是参与真实 AI 应用工程实践的机会，希望从实习或初级岗位开始，把工程基础转化为可验证的 AI 交付能力。',
    projectPitch: '我不会把 ERP 包装成 AI 项目。它证明的是工程底座：业务建模、权限、事务、审计和测试。AI 方向我会用独立项目证明模型 API、RAG、Tool Calling 与评估能力，并明确区分已有证据和待补充经验。'
  }
};

const seedState = {
  version: 2,
  meta: { name:'求职研发工作台 · ERP Evidence Hub', updatedAt:'2026-11-28T07:30:00+08:00', storage:'local', repoVerifiedAt:'2026-11-28T07:30:00+08:00' },
  preferences: { direction:'fullstack', theme:'light' },
  profile: { name:'求职者', education:'软件工程本科', graduation:'2027 届', salaryFloor:7000, cities:['上海','杭州','南京','苏州','其他江浙沪城市','成都','重庆','广州','深圳','东莞'] },
  repo: {
    owner:'3578190277jqx', name:'erp', url:`https://github.com/${REPO}`, main:{sha:MAIN_SHA, note:'仅 README 引导页，完整实现未合并'}, branch:{name:BRANCH, sha:SHA},
    pr:{number:1, title:'feat: 家居 ERP 业务首版与 v1.1.13 十四次评审优化', state:'open', merged:false, mergedAt:null, mergeable:false, changedFiles:269, additions:13676, deletions:2, updatedAt:'2026-11-03T14:54:43Z', url:PR_URL},
    stages:{branchImplemented:true, prSubmitted:true, prMerged:false, mainContains:false, deployed:false, inUse:false}, checks:'10 个 check runs 均为 success', lastVerified:'2026-11-28T07:30:00+08:00', live:false
  },
  project: {
    name:'栖木家居 ERP', positioning:'中文全屋定制业务系统实践', problem:'把客户、报价、订单、生产采购、库存、交付与售后流程串联起来，保留业务状态与审计证据。', roles:'老板、店长、导购、设计师、量尺员、拆单员、生产计划、采购、仓管、物流、安装师傅、售后、财务、经销商', stage:'开发分支已实现，PR 已提交，未合并 main', branch:BRANCH, mainStatus:'不能外推到 main 已上线', evidenceIds:['E001','E002','E003','E004','E005','E006','E007','E008','E009','E010','E011','E012']
  },
  evidence: evidenceSeed,
  technologies: techSeed,
  jobs: [],
  jds: [],
  resume: JSON.parse(JSON.stringify(directionContent)),
  resumeLocks: { fullstack:{}, ai:{} },
  resumeVersions: [],
  questions: questionSeed,
  attempts: [],
  mistakes: [],
  learningTasks: [
    { id:'L001', title:'补充 ERP 个人贡献清单与代码证据', direction:'fullstack', priority:'高', estimate:3, status:'todo', note:'主观估计 3 小时；选择 2–3 个模块写清个人动作、代码位置和验证。' },
    { id:'L002', title:'本机复跑 ERP 测试并保存日志', direction:'both', priority:'高', estimate:4, status:'todo', note:'主观估计 4 小时；记录 Python 版本、数据库、命令、结果和失败边界。' },
    { id:'L003', title:'验证 Docker 构建与启动', direction:'fullstack', priority:'中', estimate:3, status:'todo', note:'主观估计 3 小时；没有成功记录前不能写“容器化部署”。' },
    { id:'L004', title:'完成独立模型 API + RAG 评估项目', direction:'ai', priority:'高', estimate:16, status:'todo', note:'主观估计 16 小时；保留评估集、检索命中、忠实度和失败案例。' },
    { id:'L005', title:'实现带权限与幂等的 Tool Calling Agent', direction:'ai', priority:'高', estimate:20, status:'todo', note:'主观估计 20 小时；覆盖参数校验、超时、重试、人工确认与审计。' },
    { id:'L006', title:'整理 Java / Spring 后端专项练习', direction:'fullstack', priority:'中', estimate:12, status:'todo', note:'主观估计 12 小时；与 ERP 的 Python 技术栈分开记录。' }
  ],
  tasks: [
    { id:'T001', title:'补充 ERP 个人贡献边界', priority:'高', due:'2026-11-29', done:false },
    { id:'T002', title:'本机复跑测试并导出日志', priority:'高', due:'2026-11-30', done:false },
    { id:'T003', title:'添加 3 个目标岗位并粘贴 JD', priority:'中', due:'2026-12-02', done:false },
    { id:'T004', title:'完成 90 秒自我介绍录制', priority:'中', due:'2026-12-03', done:false }
  ]
};

window.ERP_SEED = seedState;
window.REPO_CONST = { REPO, BRANCH, SHA, MAIN_SHA, PR_URL, fileUrl };
window.DIRECTION_CONTENT = directionContent;
