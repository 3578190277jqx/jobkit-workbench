const STORAGE_KEY = 'erp-evidence-hub-v2';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = (p = 'id') => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const esc = (v = '') => String(v).replace(/[&<>'"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[c]));
const nowISO = () => new Date().toISOString();
const dateLabel = (v) => { if (!v) return '未设置'; const exact = String(v).match(/^(\d{4}-\d{2}-\d{2})/); if (exact) return exact[1]; const d = new Date(v); return Number.isNaN(d.getTime()) ? v : `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const clone = (v) => JSON.parse(JSON.stringify(v));
const isRecord = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const resumeFieldKeys = ['positioning','intent','projectIntro','highlights','techStack','projectExperience','boss','intro30','intro60','intro180','projectPitch'];
const stateArrayKeys = ['evidence','technologies','jobs','jds','resumeVersions','questions','attempts','mistakes','learningTasks','tasks'];
let storageRecoveryWarning = '';
let storageRecoveryBlocked = false;

function validateStateShape(value) {
  if (!isRecord(value) || value.version !== 2 || !isRecord(value.meta) || !isRecord(value.preferences) || !isRecord(value.profile) || !isRecord(value.repo) || !isRecord(value.project) || !isRecord(value.resume) || !isRecord(value.resumeLocks)) return false;
  if (!stateArrayKeys.every(key => Array.isArray(value[key]) && value[key].every(isRecord))) return false;
  if (!['fullstack','ai'].every(direction => isRecord(value.resume[direction]) && resumeFieldKeys.every(key => typeof value.resume[direction][key] === 'string'))) return false;
  if (!['fullstack','ai'].every(direction => !value.resumeLocks[direction] || isRecord(value.resumeLocks[direction]))) return false;
  if (!['main','branch','pr','stages'].every(key => isRecord(value.repo[key]))) return false;
  if (!['fullstack','ai'].includes(value.preferences.direction)) return false;
  if (!value.jds.every(jd => Array.isArray(jd.requirements) && jd.requirements.every(isRecord))) return false;
  if (!value.evidence.every(e => typeof e.id === 'string' && typeof e.title === 'string')) return false;
  if (!value.technologies.every(t => typeof t.id === 'string' && typeof t.name === 'string')) return false;
  if (!value.jobs.every(j => typeof j.company === 'string' && typeof j.role === 'string')) return false;
  if (!value.questions.every(q => typeof q.id === 'string' && typeof q.title === 'string')) return false;
  if (!value.mistakes.every(m => typeof m.title === 'string')) return false;
  if (!value.learningTasks.every(t => typeof t.title === 'string') || !value.tasks.every(t => typeof t.title === 'string')) return false;
  if (!value.resumeVersions.every(version => ['fullstack','ai'].includes(version.direction) && isRecord(version.content))) return false;
  if (!Array.isArray(value.project.difficulties) || !value.project.difficulties.every(isRecord)) return false;
  if (!Array.isArray(value.project.achievements) || !value.project.achievements.every(isRecord)) return false;
  return true;
}

function normalizeState(raw) {
  const seed = clone(window.ERP_SEED);
  const value = { ...seed, ...raw };
  value.preferences = { ...seed.preferences, ...(raw.preferences || {}) };
  value.profile = { ...seed.profile, ...(raw.profile || {}), cities: Array.isArray(raw.profile?.cities) ? raw.profile.cities : seed.profile.cities };
  value.repo = { ...seed.repo, ...(raw.repo || {}) };
  value.repo.main = { ...seed.repo.main, ...(raw.repo?.main || {}) };
  value.repo.branch = { ...seed.repo.branch, ...(raw.repo?.branch || {}) };
  value.repo.pr = { ...seed.repo.pr, ...(raw.repo?.pr || {}) };
  value.repo.stages = { ...seed.repo.stages, ...(raw.repo?.stages || {}) };
  value.project = { ...seed.project, ...(raw.project || {}), difficulties: Array.isArray(raw.project?.difficulties) ? raw.project.difficulties : [], achievements: Array.isArray(raw.project?.achievements) ? raw.project.achievements : [] };
  value.resumeLocks = { fullstack:{}, ai:{}, ...(raw.resumeLocks || {}) };
  value.evidence = value.evidence.map(e => ({ ...e, techIds:Array.isArray(e.techIds) ? e.techIds.map(String) : [], techStatuses:isRecord(e.techStatuses) ? e.techStatuses : {}, sha:String(e.sha || ''), supports:String(e.supports || ''), limits:String(e.limits || ''), path:String(e.path || '') }));
  value.technologies = value.technologies.map(t => ({ ...t, evidenceIds:Array.isArray(t.evidenceIds) ? t.evidenceIds : [] }));
  value.jobs = value.jobs.map(j => ({ ...j, cities:Array.isArray(j.cities) ? j.cities : [], jdText:String(j.jdText || '') }));
  value.jds = value.jds.map(j => ({ ...j, details:{ responsibilities:'', education:'', internshipDuration:'', ...(isRecord(j.details) ? j.details : {}) }, requirements:Array.isArray(j.requirements) ? j.requirements.map(r=>({...r,name:String(r.name||''),techId:String(r.techId||'')})) : [] }));
  value.questions = value.questions.map(q => ({ ...q, tags:Array.isArray(q.tags) ? q.tags : [], evidenceIds:Array.isArray(q.evidenceIds) ? q.evidenceIds : [] }));
  value.attempts = value.attempts.map(a => ({ ...a, tips:Array.isArray(a.tips) ? a.tips : [] }));
  value.resumeVersions = value.resumeVersions.map(v => ({ ...v, content:isRecord(v.content) ? v.content : clone(seed.resume[v.direction] || seed.resume.fullstack) }));
  value.mistakes = value.mistakes.map(m=>({...m,note:String(m.note||''),questionId:String(m.questionId||''),attemptId:String(m.attemptId||'')}));
  value.learningTasks = value.learningTasks.map(t=>({...t,note:String(t.note||''),sourceMistakeId:String(t.sourceMistakeId||'')}));
  value.interviewDrafts = isRecord(value.interviewDrafts) ? value.interviewDrafts : {};
  value.plans = Array.isArray(value.plans) ? value.plans : [];
  return value;
}

function quarantineStoredData(raw) {
  storageRecoveryBlocked = true;
  const key = `${STORAGE_KEY}-recovery-${Date.now()}`;
  try {
    localStorage.setItem(key, raw);
    storageRecoveryWarning = `检测到损坏或不兼容的本机数据，未覆盖原内容。原始文本已备份到 ${key}，当前显示种子数据。`;
  } catch {
    storageRecoveryWarning = '检测到损坏或不兼容的本机数据，且浏览器存储不可用，无法创建备份。当前显示种子数据。';
  }
}

function loadState() {
  let raw;
  try { raw = localStorage.getItem(STORAGE_KEY); } catch { storageRecoveryBlocked = true; storageRecoveryWarning = '无法读取本机浏览器存储，当前显示种子数据。'; return clone(window.ERP_SEED); }
  if (!raw) { stateDirty = true; return clone(window.ERP_SEED); }
  let parsed;
  try { parsed = JSON.parse(raw); } catch { quarantineStoredData(raw); return clone(window.ERP_SEED); }
  if (!validateStateShape(parsed)) { quarantineStoredData(raw); return clone(window.ERP_SEED); }
  return normalizeState(parsed);
}

const icons = {
  grid:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
  briefcase:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h20M10 12h4"/></svg>',
  compare:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 7h16M4 17h16M8 3v8M16 13v8"/></svg>',
  box:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m12 3 9 5-9 5-9-5 9-5ZM3 8v9l9 5 9-5V8M12 13v9"/></svg>',
  folder:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>',
  git:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="6" r="2"/><path d="M6 7v10M18 8c0 6-12 3-12 9"/></svg>',
  layers:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/></svg>',
  file:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6M8 13h8M8 17h6"/></svg>',
  mic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3M8 22h8"/></svg>',
  book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-3-2H4ZM20 4h-4a3 3 0 0 0-3 3v14a4 4 0 0 1 3-2h4Z"/></svg>',
  route:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="6" cy="5" r="2"/><circle cx="18" cy="19" r="2"/><path d="M6 7v8a4 4 0 0 0 4 4h6M8 5h6a4 4 0 0 1 4 4v2"/></svg>',
  database:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
  shield:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/></svg>',
  arrow:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>',
  moon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/></svg>',
  sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/></svg>',
  save:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M7 3v6h9V3M7 21v-8h10v8"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
  close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>',
  copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg>',
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6h18M8 6V4h8v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/></svg>',
  download:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3v12m-4-4 4 4 4-4M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg>',
  upload:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m5 12 4 4L19 6"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="m8 5 11 7-11 7Z"/></svg>',
  pause:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM14 5h4v14h-4z"/></svg>',
  reset:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/></svg>',
  lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  unlock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8-1"/></svg>',
  link:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/></svg>',
  alert:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5M12 18h.01"/></svg>',
  refresh:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-2l2 3M4 16l2 3a7 7 0 0 0 12-2"/></svg>',
  filter:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 5h16M7 12h10M10 19h4"/></svg>',
  external:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M14 3h7v7M21 3l-9 9M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/></svg>'
};
const icon = (name) => `<span class="icon" aria-hidden="true">${icons[name] || icons.box}</span>`;

let stateDirty = false;
let storageWriteFailed = false;
let state = loadState();
let currentView = location.hash.slice(1) || 'dashboard';
let saveTimer, toastTimer, timerInterval;
let timerSeconds = 0, timerRunning = false;
let activeQuestionId = state.questions[0]?.id;
let activeResumeSection = 'positioning';
let activeJDId = null;
let compareJDIds = [];
let showReference = false;
let lastFocused = null;
let jdDraft = emptyJD();
let filters = {
  jobs:{ q:'', cities:[], direction:'all', size:'all', status:'all', unit:'all', min:'' },
  evidence:{ q:'', status:'all', tech:'all', module:'all', direction:'all', sort:'updated' },
  skills:{ q:'', category:'all', erp:'all' },
  questions:{ q:'', category:'all' },
  mistakes:{ q:'', status:'all', mastery:'all' }
};

const viewNames = { dashboard:'总览', jobs:'岗位库', jd:'JD 对比', erp:'ERP 项目', evidence:'证据中心', github:'GitHub 跟踪', skills:'技术能力', resume:'简历话术', interview:'面试训练', mistakes:'错题复盘', growth:'成长规划', data:'数据管理' };
const statusLabels = { proven:'已有证据证明', pending:'仍需补充或验证', branch_only:'不能外推到 main 已上线' };
const statusClass = { proven:'green', pending:'coral', branch_only:'red' };
const jobStatus = { saved:'感兴趣', applied:'已投递', interview:'面试中', offer:'已获 Offer', rejected:'已结束' };
const jobStatusClass = { saved:'purple', applied:'blue', interview:'coral', offer:'green', rejected:'' };
const erpStatusLabels = { code:'ERP 代码证据', test:'ERP 测试证据', config:'仅配置 / 文档', none:'无 ERP 证据' };
const personalLabels = { '待自评':'待自评', '已有 ERP 代码证据':'已有 ERP 代码证据', '其他项目待补充':'其他项目待补充', '学习中':'学习中', '尚未掌握':'尚未掌握' };
const salarySourceLabels = { jd:'JD 明示薪资', survey:'外部调查参考区间', expected:'用户期望薪资', estimate:'未验证薪资估计' };
const priorityLabels = { '高':'高', '中':'中', '低':'低' };

function emptyJD() { return { id:null, title:'', company:'', text:'', requirements:[], details:{ responsibilities:'', education:'', internshipDuration:'' }, competitiveness:null }; }
function touch() { state.meta.updatedAt = nowISO(); stateDirty = true; }
function setSaveStatus(label, failed = false) {
  const el = $('#saveState');
  if (el) el.innerHTML = `<span class="status-dot${failed ? ' error' : ''}"></span><span>${esc(label)}</span>`;
}
function commitState(showError = true) {
  clearTimeout(saveTimer);
  if (storageRecoveryBlocked) {
    setSaveStatus('原数据已隔离', true);
    if (showError) toast('为保护原始数据，自动保存已暂停。请到数据管理导出或导入有效备份。');
    return false;
  }
  if (!stateDirty) return true;
  touch();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    stateDirty = false;
    storageWriteFailed = false;
    setSaveStatus('已保存到本机');
    return true;
  } catch {
    storageWriteFailed = true;
    setSaveStatus('存储失败', true);
    if (showError) toast('浏览器存储不可用，本次修改尚未保存，请立即导出 JSON 备份。');
    return false;
  }
}
function saveState(immediate = false) {
  touch();
  setSaveStatus('保存中…');
  clearTimeout(saveTimer);
  if (immediate) return commitState();
  saveTimer = setTimeout(() => commitState(), 250);
  return true;
}
function saveAndNotify(message) { const saved=saveState(true); render(); if(saved)toast(message); }
function toast(message) {
  const el = $('#toast'); el.textContent = message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}
function applyTheme() {
  document.documentElement.dataset.theme = state.preferences.theme || 'light';
  $('#themeToggle').innerHTML = icon(state.preferences.theme === 'dark' ? 'sun' : 'moon');
}
function setDirection(direction) {
  state.preferences.direction = direction;
  $$('.direction-switch button').forEach(b => b.classList.toggle('active', b.dataset.direction === direction));
  saveState(); render();
}
function navigate(view) {
  if (!viewNames[view]) view = 'dashboard';
  currentView = view;
  history.replaceState(null, '', `#${view}`);
  render(); window.scrollTo({ top:0, behavior:'instant' });
}
function render() {
  $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === currentView));
  $$('.direction-switch button').forEach(b => b.classList.toggle('active', b.dataset.direction === state.preferences.direction));
  $('#jobCount').textContent = state.jobs.length;
  $('#evidenceCount').textContent = state.evidence.filter(e => !e.archived).length;
  const root = $('#viewRoot');
  const renderers = { dashboard:dashboardView, jobs:jobsView, jd:jdView, erp:erpView, evidence:evidenceView, github:githubView, skills:skillsView, resume:resumeView, interview:interviewView, mistakes:mistakesView, growth:growthView, data:dataView };
  root.innerHTML = (renderers[currentView] || dashboardView)();
  root.classList.remove('view-root'); void root.offsetWidth; root.classList.add('view-root');
}

function evidenceFieldScore(e) {
  const checks = [e.path, e.branch, e.sha, e.verification, e.result, e.supports, e.limits, e.updatedAt];
  return Math.round(checks.filter(Boolean).length / checks.length * 100);
}
function directionCoverage(direction = state.preferences.direction) {
  const dims = direction === 'ai'
    ? [['Python 后端',['E001','E011']],['工程测试',['E009']],['权限与事务',['E005','E006']],['模型 API',[]],['RAG / 向量检索',[]],['Agent / Tool Calling',[]],['AI 评估集',[]],['AI 部署验证',[]]]
    : [['业务建模',['E001']],['后端架构',['E011']],['核心流程',['E002','E003','E004']],['数据与并发',['E005']],['权限安全',['E006','E007']],['测试 CI',['E009']],['运行部署',['E010']],['生产验证',[]]];
  const proven = dims.filter(([, ids]) => ids.some(id => state.evidence.find(e => e.id === id)?.status === 'proven')).length;
  return { score:Math.round(proven / dims.length * 100), dims, proven, total:dims.length };
}
function resumeProgress() {
  const fields = Object.values(state.resume[state.preferences.direction] || {});
  return Math.round(fields.filter(v => String(v).trim().length >= 40 && !String(v).includes('待补充')).length / fields.length * 100);
}
function interviewProgress() { return Math.round(new Set(state.attempts.map(a => a.questionId)).size / state.questions.length * 100); }
function pendingEvidence() { return state.evidence.filter(e => !e.archived && e.status !== 'proven').length; }
function provenTechCount() { return state.technologies.filter(t => ['code','test'].includes(t.erpStatus)).length; }
function hasTrustedSalary(job) { return ['jd','survey','expected'].includes(job.salarySource) && (job.salaryAmount != null || !!job.salary); }
function monthlySalaryK(job) {
  if (job?.salaryUnit !== 'month' || !hasTrustedSalary(job) || job.salaryAmount == null) return null;
  const amount = Number(job.salaryAmount);
  if (!Number.isFinite(amount)) return null;
  return amount > 100 ? amount / 1000 : amount;
}
function salaryText(job) {
  if (!hasTrustedSalary(job)) return '暂无可信薪资数据';
  const unit = job.salaryUnit === 'day' ? '/天' : '/月';
  const value = job.salaryAmount != null ? (job.salaryUnit === 'day' ? `${job.salaryAmount} 元${unit}` : `${monthlySalaryK(job) ?? job.salaryAmount}K${unit}`) : job.salary;
  return `${value} · ${salarySourceLabels[job.salarySource] || '来源待标注'}`;
}
function salaryFloorK() {
  const floor = Number(state.profile.salaryFloor || 7);
  return floor > 100 ? floor / 1000 : floor;
}
function belowSalaryFloor(job) {
  const monthly = monthlySalaryK(job);
  return job.type === 'formal' && monthly != null && monthly < salaryFloorK();
}
function sourceParts(e) {
  const raw = String(e.path || '').trim();
  const links = [];
  const errors = [];
  if (!raw) return { links, errors:['未填写来源，请手动补充。'] };
  raw.split(';').forEach(part => {
    const match = part.trim().match(/^(.+?)(?::(\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*))?$/);
    if (!match) {
      errors.push(part.trim());
      return;
    }
    const file = match[1].trim();
    if (!/^[A-Za-z0-9_./-]+$/.test(file)) {
      errors.push(part.trim());
      return;
    }
    const ranges = match[2] ? match[2].split(',') : [null];
    ranges.forEach(range => {
      const nums = range?.split('-').map(Number);
      if (nums && (nums.some(n=>!Number.isInteger(n)||n<1) || (nums.length===2 && nums[0]>nums[1]))) {
        errors.push(part.trim());
        return;
      }
      const anchor = nums ? `#L${nums[0]}${nums[1]?`-L${nums[1]}`:''}` : '';
      links.push({ file, range, url:`${window.REPO_CONST.fileUrl(file,e.sha)}${anchor}` });
    });
  });
  return { links, errors };
}

function pageHeading(eyebrow, title, subtitle, actions = '') {
  return `<section class="page-heading"><div><div class="eyebrow"><span class="eyebrow-line"></span>${eyebrow}</div><h1>${title}</h1><p class="heading-subtitle">${subtitle}</p></div><div class="heading-actions">${actions}</div></section>`;
}
function badge(text, cls = '') { return `<span class="status-badge ${cls}">${esc(text)}</span>`; }
function tag(text, cls = '') { return `<span class="tag ${cls}">${esc(text)}</span>`; }
function empty(title, text, action = '') { return `<div class="empty-state"><div class="empty-symbol">＋</div><h3>${title}</h3><p>${text}</p>${action}</div>`; }

function dashboardView() {
  const coverage = directionCoverage();
  const doneTasks = state.tasks.filter(t => t.done).length;
  const recent = [...state.evidence].sort((a,b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,5);
  const openJobs = state.jobs.filter(j => ['saved','applied','interview'].includes(j.stage)).length;
  return `${pageHeading('EVIDENCE-FIRST JOB SEARCH', '求职总览', `软件工程本科 · 2027 届 · 实习 / 校招 · 正式月薪底线 7K · 当前方向：${state.preferences.direction === 'ai' ? 'AI 应用' : '中文全栈'} · 更新于 ${dateLabel(state.meta.updatedAt)}`, `<button class="button button-quiet" data-action="go" data-view="data">${icon('download')}导出备份</button><button class="button button-dark" data-action="add-job">${icon('plus')}添加岗位</button>`)}
    <div class="fact-banner">${icon('shield')}<div><strong>事实边界：${state.repo.stages.mainContains?'main 已包含核心实现路径':'核心实现仍在开发分支'}</strong><p>PR #1 当前${state.repo.pr.merged ? '已合并' : '未合并'}；main ${state.repo.stages.mainContains ? '已包含' : '未包含'}全部核心实现路径。路径存在不等于功能已验收，任何“已上线 / 生产 / 商业价值”表述都需要独立证据。</p></div><button class="text-link" data-action="go" data-view="github">查看链路 ${icon('arrow')}</button></div>
    <section class="metrics-grid">
      <article class="metric-card featured"><div class="metric-label"><span>ERP 证据覆盖 · ${state.preferences.direction === 'ai' ? 'AI 应用' : '中文全栈'}</span><span class="metric-icon">${icon('target')}</span></div><div class="metric-main"><strong class="metric-number">${coverage.score}</strong><span class="metric-unit">/ 100</span></div><div class="metric-foot">${coverage.proven}/${coverage.total} 个维度有证据 · 非能力评分</div><div class="readiness-track"><div class="readiness-fill" style="width:${coverage.score}%"></div></div></article>
      <article class="metric-card"><div class="metric-label"><span>证据卡</span><span class="metric-icon">${icon('folder')}</span></div><div class="metric-main"><strong class="metric-number">${state.evidence.filter(e=>!e.archived).length}</strong><span class="metric-unit">张</span></div><div class="metric-foot">${pendingEvidence()} 张待补充或验证</div></article>
      <article class="metric-card"><div class="metric-label"><span>ERP 证据覆盖技术</span><span class="metric-icon">${icon('layers')}</span></div><div class="metric-main"><strong class="metric-number">${provenTechCount()}</strong><span class="metric-unit">项</span></div><div class="metric-foot">代码或测试证据，不代表个人精通</div></article>
      <article class="metric-card"><div class="metric-label"><span>收藏 / 分析岗位</span><span class="metric-icon">${icon('briefcase')}</span></div><div class="metric-main"><strong class="metric-number">${state.jobs.length}</strong><span class="metric-unit">/ ${state.jds.length} JD</span></div><div class="metric-foot">${openJobs} 个机会仍在推进</div></article>
      <article class="metric-card"><div class="metric-label"><span>简历准备度</span><span class="metric-icon">${icon('file')}</span></div><div class="metric-main"><strong class="metric-number">${resumeProgress()}</strong><span class="metric-unit">%</span></div><div class="metric-foot">按段落完整度计算，可编辑</div></article>
    </section>
    <section class="dashboard-grid">
      <article class="card"><div class="card-header"><h2 class="card-title">${icon('check')}本周求职准备任务</h2><span class="card-kicker">${doneTasks}/${state.tasks.length} 完成</span></div><div class="card-body"><div class="focus-list">${state.tasks.map(t => `<label class="focus-item ${t.done?'done':''}"><input class="check" type="checkbox" data-action="toggle-task" data-id="${t.id}" ${t.done?'checked':''}><span class="focus-copy"><strong>${esc(t.title)}</strong><small>截止 ${esc(t.due||'未设置')} · ${esc(t.priority)}优先级</small></span>${tag(t.priority,t.priority==='高'?'tag-coral':'')}</label>`).join('') || '<p class="muted small">暂无任务，添加一个可执行行动。</p>'}</div><div class="divider"></div><div class="progress-summary"><span>任务推进</span><strong>${state.tasks.length?Math.round(doneTasks/state.tasks.length*100):0}%</strong></div><div class="progress-track"><div class="progress-fill lime" style="width:${state.tasks.length?doneTasks/state.tasks.length*100:0}%"></div></div></div></article>
      <article class="card"><div class="card-header"><h2 class="card-title">${icon('mic')}面试训练进度</h2><button class="text-link" data-action="go" data-view="interview">开始练习 ${icon('arrow')}</button></div><div class="card-body"><div class="metric-main"><strong class="metric-number">${new Set(state.attempts.map(a=>a.questionId)).size}</strong><span class="metric-unit">/ ${state.questions.length} 题已练习</span></div><div class="progress-track" style="margin:14px 0 18px"><div class="progress-fill blue" style="width:${interviewProgress()}%"></div></div><div class="kv-grid"><div class="kv-item"><span>错题待复习</span><strong>${state.mistakes.filter(m=>m.status!=='mastered').length}</strong></div><div class="kv-item"><span>累计作答</span><strong>${state.attempts.length}</strong></div></div></div></article>
    </section>
    <section class="section-block"><div class="section-heading"><div><h2>最近更新的证据</h2><p>每条结论都可以回到文件、分支、提交与验证记录。</p></div><button class="text-link" data-action="go" data-view="evidence">证据中心 ${icon('arrow')}</button></div><div class="table-wrap"><table><thead><tr><th>证据</th><th>状态</th><th>支持结论</th><th>分支边界</th><th>更新</th><th></th></tr></thead><tbody>${recent.map(e=>`<tr><td><div class="table-title">${esc(e.title)}</div><div class="table-sub mono">${esc(e.path)}</div></td><td>${badge(statusLabels[e.status],statusClass[e.status])}</td><td>${esc(e.supports.slice(0,70))}…</td><td>${badge(e.boundary==='branch_only'?'不能外推到 main 已上线':'已有 main 证据',e.boundary==='branch_only'?'red':'green')}</td><td class="nowrap">${esc(e.updatedAt)}</td><td><button class="button button-small button-quiet" data-action="open-evidence" data-id="${e.id}">查看</button></td></tr>`).join('')}</tbody></table></div></section>`;
}

function jobsView() {
  const f = filters.jobs;
  const cities = [...new Set(state.profile.cities)];
  const rows = state.jobs.filter(j => {
    const hay = `${j.company}${j.role}${j.jdText||''}`.toLowerCase();
    return (!f.q || hay.includes(f.q.toLowerCase())) && (!f.cities.length || j.cities.some(c=>f.cities.includes(c))) && (f.direction==='all'||j.direction===f.direction) && (f.size==='all'||j.size===f.size) && (f.status==='all'||j.stage===f.status) && (f.unit==='all'||j.salaryUnit===f.unit) && (!f.min || (monthlySalaryK(j) != null && monthlySalaryK(j) >= Number(f.min)));
  });
  return `${pageHeading('JOB DATABASE','岗位库','区分实习日薪、实习月薪与正式月薪；没有可靠来源时显示“暂无可信薪资数据”。',`<button class="button button-dark" data-action="add-job">${icon('plus')}添加岗位</button>`)}
    <div class="card" style="padding:14px;margin-bottom:16px"><div class="toolbar" style="margin:0"><label class="search-box">${icon('search')}<input id="jobSearch" value="${esc(f.q)}" placeholder="搜索公司、岗位或 JD…"></label><div class="row wrap"><select class="select" data-filter="job-direction"><option value="all">全部方向</option>${[['fullstack','中文全栈'],['ai','AI 应用']].map(([v,l])=>`<option value="${v}" ${f.direction===v?'selected':''}>${l}</option>`).join('')}</select><select class="select" data-filter="job-size"><option value="all">全部规模</option>${['初创','中小','大型'].map(v=>`<option ${f.size===v?'selected':''}>${v}</option>`).join('')}</select><select class="select" data-filter="job-status"><option value="all">全部状态</option>${Object.entries(jobStatus).map(([v,l])=>`<option value="${v}" ${f.status===v?'selected':''}>${l}</option>`).join('')}</select><select class="select" data-filter="job-unit"><option value="all">全部薪资单位</option><option value="day" ${f.unit==='day'?'selected':''}>实习日薪</option><option value="month" ${f.unit==='month'?'selected':''}>月薪</option></select><input class="input" style="width:110px" data-filter="job-min" type="number" min="0" placeholder="最低月薪 K" title="仅筛选可信月薪，日薪与未知薪资不参与比较" value="${esc(f.min)}"><details class="city-filter"><summary class="button button-quiet">城市 ${f.cities.length?`(${f.cities.length})`:''}</summary><div class="city-menu">${cities.map(c=>`<label class="checkbox-chip"><input type="checkbox" data-filter="job-city" value="${c}" ${f.cities.includes(c)?'checked':''}>${c}</label>`).join('')}</div></details></div></div></div>
    ${rows.length?`<div class="table-wrap"><table><thead><tr><th>公司 / 岗位</th><th>城市</th><th>类型</th><th>薪资（来源）</th><th>投递状态</th><th>匹配度</th><th>下一步</th><th>操作</th></tr></thead><tbody>${rows.map(j=>`<tr><td><div class="table-title">${esc(j.role)}</div><div class="table-sub">${esc(j.company)} · ${esc(j.size||'规模待补充')}</div></td><td>${j.cities.map(esc).join('、')}</td><td>${j.type==='formal'?'正式岗位':j.type==='internship'?'实习':'待补充'}<div class="table-sub">${j.direction==='ai'?'AI 应用':'中文全栈'}</div></td><td>${esc(salaryText(j))}${belowSalaryFloor(j)?`<div class="table-sub" style="color:var(--red)">低于 ${salaryFloorK()}K 正式月薪底线</div>`:''}</td><td>${badge(jobStatus[j.stage],jobStatusClass[j.stage])}</td><td>${j.match==null?'未评估':`${j.match}%`}</td><td>${esc(j.next||'待设置')}</td><td><div class="row"><button class="icon-button" data-action="edit-job" data-id="${j.id}" aria-label="编辑岗位">${icon('edit')}</button><button class="icon-button" data-action="analyze-job" data-id="${j.id}" aria-label="分析 JD">${icon('compare')}</button><button class="icon-button" data-action="delete-job" data-id="${j.id}" aria-label="删除岗位">${icon('trash')}</button></div></td></tr>`).join('')}</tbody></table></div>`:empty('还没有匹配的岗位','添加第一条岗位，记录 JD、薪资单位、城市与下一步行动。',`<button class="button button-dark" data-action="add-job">添加岗位</button>`)}`;
}

function jdView() {
  const selected = state.jds.find(j=>j.id===activeJDId);
  const draft = selected || jdDraft;
  const requirements = draft.requirements || [];
  const score = jdMatchScore(draft);
  const compare = state.jds.filter(j=>compareJDIds.includes(j.id));
  return `${pageHeading('JD COMPARISON','JD 智能对比中心','规则辅助提取，可逐项编辑；证据匹配度与主观竞争力分开呈现。',`<button class="button button-quiet" data-action="new-jd">${icon('plus')}新建 JD</button><button class="button button-dark" data-action="save-jd">${icon('save')}保存 JD</button>`)}
    <div class="jd-layout"><div class="stack"><article class="card"><div class="card-header"><h2 class="card-title">${icon('file')}JD 原文与提取</h2><span class="card-kicker">本地规则提取 · 不会上传</span></div><div class="card-body"><div class="form-grid"><div class="form-field"><label>岗位名称</label><input class="input" id="jdTitle" value="${esc(draft.title||'')}" placeholder="例如：AI 应用开发工程师"></div><div class="form-field"><label>公司名称</label><input class="input" id="jdCompany" value="${esc(draft.company||'')}" placeholder="公司名称"></div></div><div class="form-field"><label>JD 原文</label><textarea id="jdText" class="jd-editor" placeholder="粘贴完整 JD…">${esc(draft.text||'')}</textarea></div><div class="form-grid"><div class="form-field full"><label>职责提取（可修订）</label><input class="input" id="jdResponsibilities" value="${esc(draft.details?.responsibilities||'')}" placeholder="未提取到时留空"></div><div class="form-field"><label>学历要求（可修订）</label><input class="input" id="jdEducation" value="${esc(draft.details?.education||'')}" placeholder="未提取到时留空"></div><div class="form-field"><label>实习时长（可修订）</label><input class="input" id="jdInternshipDuration" value="${esc(draft.details?.internshipDuration||'')}" placeholder="未提取到时留空"></div></div><div class="row-between"><span class="tiny muted">识别技术词后生成可编辑矩阵，不代表自动判断个人能力。</span><button class="button button-accent button-small" data-action="extract-jd">${icon('refresh')}重新提取</button></div></div></article>
      <article class="card"><div class="card-header"><h2 class="card-title">${icon('compare')}匹配矩阵</h2><span class="card-kicker">${requirements.length} 项技术要求</span></div><div class="card-body">${requirements.length?`<div class="requirement-row tiny muted"><strong>技术</strong><span>重要度</span><span>ERP 证据</span><span>个人掌握</span><span>学习优先级</span></div>${requirements.map((r,i)=>`<div class="requirement-row"><input value="${esc(r.name)}" data-req-index="${i}" data-req-field="name"><select data-req-index="${i}" data-req-field="importance"><option value="must" ${r.importance==='must'?'selected':''}>必须</option><option value="plus" ${r.importance==='plus'?'selected':''}>加分</option></select><select data-req-index="${i}" data-req-field="erpStatus" ${state.technologies.some(t=>t.id===r.techId||t.name.toLowerCase()===String(r.name).toLowerCase())?'disabled title="由证据与关联技术自动计算"':''}>${[['unknown','待核实'],['code','代码证据'],['test','测试证据'],['none','无证据']].map(([v,l])=>`<option value="${v}" ${currentERPStatus(r)===v?'selected':''}>${l}</option>`).join('')}</select><select data-req-index="${i}" data-req-field="personalStatus">${[['待自评','待自评'],['学习中','学习中'],['已掌握','已掌握'],['尚未掌握','尚未掌握']].map(([v,l])=>`<option value="${v}" ${r.personalStatus===v?'selected':''}>${l}</option>`).join('')}</select><select data-req-index="${i}" data-req-field="priority">${['高','中','低'].map(v=>`<option ${r.priority===v?'selected':''}>${v}</option>`).join('')}</select></div>`).join('')}`:empty('尚未提取技术要求','粘贴 JD 后点击“重新提取”，或添加岗位后从岗位库进入。')}</div></article></div>
      <div class="stack"><article class="card"><div class="card-header"><h2 class="card-title">匹配结果</h2></div><div class="card-body"><div class="metric-main"><strong class="metric-number">${score.evidence??'—'}</strong><span class="metric-unit">证据匹配度</span></div><div class="progress-track" style="margin:12px 0 16px"><div class="progress-fill lime" style="width:${score.evidence||0}%"></div></div><p class="small muted">主观竞争力估计：<strong style="color:var(--text)">${draft.competitiveness==null?'未评估':`${draft.competitiveness}%`}</strong></p><label class="tiny muted">手动调整主观竞争力（不参与证据匹配度）<input class="input" style="width:100%;margin-top:5px" type="number" min="0" max="100" id="jdCompetitiveness" value="${draft.competitiveness??''}" placeholder="0–100"></label><div class="score-explainer" style="margin-top:14px"><strong>透明权重</strong><br>证据匹配度 = 必须技术有 ERP 证据比例 × 70% + 加分技术有 ERP 证据比例 × 30%。无必须技术时仅用加分项；无技术要求时不评分。个人掌握与主观竞争力不混入该分数。</div></div></article>
      <article class="card"><div class="card-header"><h2 class="card-title">已保存 JD</h2><span class="card-kicker">${state.jds.length} 份</span></div><div class="card-body stack" style="gap:8px">${state.jds.length?state.jds.map(j=>`<div class="row-between"><button class="text-link" data-action="select-jd" data-id="${j.id}">${esc(j.title||j.company||'未命名 JD')}</button><label class="row tiny muted"><input type="checkbox" data-action="compare-jd" data-id="${j.id}" ${compareJDIds.includes(j.id)?'checked':''}>对比</label></div>`).join(''):'<p class="muted small">保存 JD 后，可多选横向比较。</p>'}</div></article>
      ${compare.length?`<article class="card"><div class="card-header"><h2 class="card-title">横向比较</h2><span class="card-kicker">${compare.length} 份 JD</span></div><div class="card-body">${jdComparison(compare)}</div></article>`:''}</div></div>`;
}

function jdMatchScore(jd) {
  const reqs = jd.requirements || [];
  const must = reqs.filter(r=>r.importance==='must'), plus = reqs.filter(r=>r.importance==='plus');
  const has = r => ['code','test'].includes(currentERPStatus(r));
  const mustScore = must.length ? must.filter(has).length / must.length : null;
  const plusScore = plus.length ? plus.filter(has).length / plus.length : null;
  let evidence = null;
  if (mustScore !== null && plusScore !== null) evidence = Math.round((mustScore*.7+plusScore*.3)*100);
  else if (mustScore !== null) evidence = Math.round(mustScore*100);
  else if (plusScore !== null) evidence = Math.round(plusScore*100);
  return { evidence };
}
function jdComparison(list) {
  const sets = list.map(j=>new Set((j.requirements||[]).map(r=>r.name)));
  const all = [...new Set(list.flatMap(j=>(j.requirements||[]).map(r=>r.name)))];
  const common = all.filter(n=>sets.every(s=>s.has(n)));
  const diff = all.filter(n=>!sets.every(s=>s.has(n)));
  const gaps = list.flatMap(j=>(j.requirements||[]).filter(r=>r.priority==='高'&&!['code','test'].includes(currentERPStatus(r))).map(r=>`${j.title||j.company}: ${r.name}`));
  return `<div class="stack"><div><strong class="small">共同技术需求</strong><p class="muted tiny">${common.length?common.map(esc).join('、'):'暂无'}</p></div><div><strong class="small">差异技术需求</strong><p class="muted tiny">${diff.length?diff.map(esc).join('、'):'暂无'}</p></div><div><strong class="small">当前证据缺口</strong><p class="muted tiny">${gaps.length?[...new Set(gaps)].map(esc).join('；'):'暂无高优先级缺口'}</p></div><div><strong class="small">推荐补强</strong><p class="muted tiny">先处理高频必须项，再决定是否投入独立项目；AI 技术不能由 ERP 代码自动证明。</p></div></div>`;
}
function jdTechLexicon() {
  const aliases = {
    javascript:['JavaScript','原生 JavaScript','JS'],
    rag:['RAG','向量检索','检索增强生成'],
    agent:['Agent','Tool Calling','工具调用','智能体'],
    llm:['模型 API','大模型','LLM'],
    docker:['Docker','Waitress'],
    devops:['GitHub Actions','CI']
  };
  const display = { javascript:'JavaScript', rag:'RAG', agent:'Agent', llm:'模型 API' };
  const items = state.technologies.map(tech => ({
    techId:tech.id,
    name:display[tech.id] || tech.name,
    aliases:aliases[tech.id] || [tech.name]
  }));
  ['MyBatis','Linux','Git','REST API'].forEach(name => items.push({ techId:'', name, aliases:[name] }));
  return items;
}
function extractJDDetails(text) {
  const clauses = String(text || '').split(/[\n；;。，,]+/).map(s=>s.trim()).filter(Boolean);
  const responsibilities = clauses.filter(s=>/负责|主要职责|工作职责|岗位职责|参与|维护|开发|完成/.test(s) && !/学历|本科|硕士|大专|博士/.test(s));
  const education = clauses.filter(s=>/学历|本科|硕士|大专|博士|中专/.test(s));
  const internshipDuration = clauses.filter(s=>/实习/.test(s) && /(\d+|[一二三四五六七八九十]+)\s*个?\s*(月|周|天)/.test(s));
  return { responsibilities:responsibilities.join('；'), education:education.join('；'), internshipDuration:internshipDuration.join('；') };
}
function extractJD() {
  const draft = currentJDDraft();
  const text = draft.text || '';
  const clauses = String(text).split(/[\n；;。，,]+/).map(s=>s.trim()).filter(Boolean);
  const found = new Map();
  jdTechLexicon().forEach(item => {
    clauses.forEach(clause => {
      const matched = item.aliases.some(alias => {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
        return new RegExp(`(?<![A-Za-z])${escaped}(?![A-Za-z])`,'i').test(clause);
      });
      if (!matched) return;
      const importance = /优先|加分|了解|plus/i.test(clause) ? 'plus' : 'must';
      const current = found.get(item.techId || item.name);
      if (!current) found.set(item.techId || item.name, { ...item, importance });
      else if (importance === 'must') current.importance = 'must';
    });
  });
  draft.requirements = [...found.values()].map(item => {
    const tech = state.technologies.find(t=>t.id===item.techId);
    const erpStatus = tech ? (tech.erpStatus==='code'?'code':tech.erpStatus==='test'?'test':'none') : 'unknown';
    return { name:item.name, techId:item.techId, importance:item.importance, erpStatus, personalStatus:tech?.personalStatus==='待自评'?'待自评':(tech?.personalStatus||'待自评'), priority:item.importance==='must'&&!['code','test'].includes(erpStatus)?'高':'中' };
  });
  draft.details = extractJDDetails(text);
  if (activeJDId) { const jd = state.jds.find(j=>j.id===activeJDId); Object.assign(jd,draft); } else jdDraft = draft;
  saveState(); render(); toast(`已提取 ${draft.requirements.length} 项技术要求和 ${Object.values(draft.details).filter(Boolean).length} 类岗位信息，请逐项核对。`);
}
function evidenceTechStatus(evidence, techId) {
  if (!evidence || evidence.archived || evidence.status !== 'proven') return 'none';
  if (evidence.techStatuses?.[techId]) return evidence.techStatuses[techId];
  if (techId === 'postgres' && String(evidence.path).includes('test_postgres')) return 'test';
  if (techId === 'testing' && String(evidence.type).includes('CI')) return 'test';
  if (String(evidence.type).includes('源码')) return 'code';
  if (String(evidence.type).includes('测试')) return 'test';
  return 'config';
}
function syncEvidenceLinks() {
  state.technologies.forEach(tech => {
    tech.evidenceIds = state.evidence.filter(e => !e.archived && (e.techIds || []).includes(tech.id)).map(e => e.id);
    const statuses = tech.evidenceIds.map(id => evidenceTechStatus(state.evidence.find(e => e.id === id), tech.id));
    tech.erpStatus = statuses.includes('code') ? 'code' : statuses.includes('test') ? 'test' : statuses.includes('config') ? 'config' : 'none';
  });
  state.jds.forEach(jd => (jd.requirements || []).forEach(req => {
    const tech = state.technologies.find(t => t.id === req.techId || t.name.toLowerCase() === String(req.name).toLowerCase());
    req.techId = tech?.id || req.techId || '';
    req.erpStatus = tech ? (['code','test'].includes(tech.erpStatus) ? tech.erpStatus : 'none') : (req.erpStatus || 'unknown');
    if(req.importance==='must' && !['code','test'].includes(req.erpStatus))req.priority='高';
  }));
}
function currentERPStatus(req) {
  const tech = state.technologies.find(t => t.id === req.techId || t.name.toLowerCase() === String(req.name).toLowerCase());
  return tech ? (['code','test'].includes(tech.erpStatus) ? tech.erpStatus : 'none') : (req.erpStatus || 'unknown');
}
function currentJDDraft() {
  const base = activeJDId ? state.jds.find(j=>j.id===activeJDId) || emptyJD() : jdDraft;
  const field = id => $(`#${id}`)?.value;
  const competitiveness = field('jdCompetitiveness');
  return {
    ...base,
    title:field('jdTitle') ?? base.title,
    company:field('jdCompany') ?? base.company,
    text:field('jdText') ?? base.text,
    competitiveness:competitiveness == null ? base.competitiveness ?? null : competitiveness === '' ? null : Number(competitiveness),
    details:{
      ...base.details,
      responsibilities:field('jdResponsibilities') ?? base.details?.responsibilities ?? '',
      education:field('jdEducation') ?? base.details?.education ?? '',
      internshipDuration:field('jdInternshipDuration') ?? base.details?.internshipDuration ?? ''
    }
  };
}

function erpView() {
  const p = state.project;
  return `${pageHeading('ERP PROJECT','家居 ERP 项目','只展示源码、文档、PR 与验证记录可以支持的结论。',`<button class="button button-quiet" data-action="open-project-edit">${icon('edit')}编辑项目介绍</button><button class="button button-dark" data-action="add-evidence">${icon('plus')}添加证据</button>`)}
    <section class="erp-hero"><article class="card erp-summary"><div class="row-between"><div><div class="eyebrow">FURNITURE ERP · DEVELOPMENT BRANCH</div><h2>${esc(p.name)}</h2></div>${badge(`PR #1 ${state.repo.pr.merged?'已合并':'未合并'}`,state.repo.pr.merged?'green':'red')}</div><p>${esc(p.problem)}</p><div class="skill-list">${tag('Django','tag-green')}${tag('服务端渲染','tag-blue')}${tag('SQLite / PostgreSQL 测试','tag-purple')}${tag('22 个注册模块','tag-coral')}</div><div class="repo-line">${icon('git')}<span class="mono">${esc(state.repo.url)}</span><a class="text-link" href="${state.repo.url}" target="_blank" rel="noreferrer">打开仓库 ${icon('external')}</a></div></article><article class="card"><div class="card-header"><h2 class="card-title">项目状态</h2></div><div class="card-body kv-grid"><div class="kv-item"><span>当前分支</span><strong class="mono">${esc(p.branch)}</strong></div><div class="kv-item"><span>main 边界</span><strong style="color:${state.repo.stages.mainContains?'var(--green)':'var(--red)'}">${esc(p.mainStatus)}</strong></div><div class="kv-item"><span>用户角色</span><strong>${esc(p.roles)}</strong></div><div class="kv-item"><span>开发阶段</span><strong>${esc(p.stage)}</strong></div></div></article></section>
    <section class="section-block"><div class="section-heading"><div><h2>技术架构</h2><p>实线节点有仓库证据；虚线节点明确待确认。</p></div><button class="text-link" data-action="go" data-view="evidence">查看证据 ${icon('arrow')}</button></div><div class="card"><div class="architecture"><div class="arch-node"><strong>浏览器</strong><small>Django 模板 · 原生 JS · Tabler</small><span class="tiny muted">E011 · erp/templates/erp/base.html:9-12</span></div><div class="arch-arrow">→</div><div class="arch-node"><strong>Django 应用</strong><small>URL / View / Service / Permission</small><span class="tiny muted">E001 / E002 / E006 · erp/services/workflows.py:10-31</span></div><div class="arch-arrow">→</div><div class="arch-node"><strong>数据与验证</strong><small>SQLite 默认 · PostgreSQL 测试 · CI</small><span class="tiny muted">E005 / E009 · erp/tests/test_postgres_concurrency.py:13-45</span></div><div class="arch-arrow">→</div><div class="arch-node unknown"><strong>生产部署</strong><small>待验证 · Docker 仅有配置</small><span class="tiny muted">E010 · compose.yml:1-17（不能证明已部署）</span></div></div></div></section>
    <section class="section-block grid-2"><article class="card"><div class="card-header"><h2 class="card-title">核心技术难点</h2><button class="text-link" data-action="add-difficulty">添加 ${icon('plus')}</button></div><div class="card-body stack">${(p.difficulties||[]).map(d=>`<div class="difficulty-card card"><h3>${esc(d.title)}</h3><p>${esc(d.problem)}</p><div class="difficulty-meta">${(d.techs||[]).map(t=>tag(t))}${tag(d.evidenceId||'待关联证据','tag-coral')}</div><p class="tiny muted">个人贡献：${esc(d.contribution||'待补充')}</p><div class="row"><button class="text-link" data-action="edit-difficulty" data-id="${d.id}">编辑</button><button class="text-link" data-action="open-evidence" data-id="${d.evidenceId}">查看证据</button></div></div>`).join('') || '<p class="muted small">暂难点卡片，添加真实问题与证据。</p>'}</div></article><article class="card"><div class="card-header"><h2 class="card-title">量化成果与指标</h2><button class="text-link" data-action="add-achievement">添加 ${icon('plus')}</button></div><div class="card-body"><div class="table-wrap"><table style="min-width:520px"><thead><tr><th>指标</th><th>前 → 后</th><th>口径 / 环境</th><th>可信度</th></tr></thead><tbody>${(p.achievements||[]).map(a=>`<tr><td>${esc(a.name)}</td><td>${esc(a.before||'未验证')} → ${esc(a.after||'未验证')}</td><td>${esc(a.method)}<div class="table-sub">${esc(a.environment)}</div></td><td>${badge(a.credibility,a.credibility==='实测'?'green':'coral')}</td></tr>`).join('')}</tbody></table></div><p class="tiny muted" style="margin:12px 0 0">没有真实测量数据的指标保持“未验证”，不生成虚构百分比。</p></div></article></section>`;
}

function evidenceView() {
  const f = filters.evidence;
  const modules = [...new Set(state.evidence.map(e=>e.module))];
  const rows = state.evidence.filter(e=>!e.archived).filter(e=>{
    const hay = `${e.title}${e.path}${e.supports}${e.limits}`.toLowerCase();
    return (!f.q||hay.includes(f.q.toLowerCase()))&&(f.status==='all'||e.status===f.status)&&(f.tech==='all'||(e.techIds||[]).includes(f.tech))&&(f.module==='all'||e.module===f.module)&&(f.direction==='all'||f.direction==='fullstack'||(e.techIds||[]).some(t=>['python','django','javascript','modeling','transaction','testing'].includes(t)));
  }).sort((a,b)=>f.sort==='title'?a.title.localeCompare(b.title,'zh'):f.sort==='score'?evidenceFieldScore(b)-evidenceFieldScore(a):String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return `${pageHeading('EVIDENCE LIBRARY','证据中心','每张卡同时记录“能证明什么”和“不能证明什么”。',`<button class="button button-dark" data-action="add-evidence">${icon('plus')}创建证据卡</button>`)}
    <div class="card" style="padding:13px;margin-bottom:16px"><div class="toolbar" style="margin:0"><label class="search-box">${icon('search')}<input id="evidenceSearch" value="${esc(f.q)}" placeholder="搜索标题、路径或结论…"></label><div class="row wrap"><select class="select" data-filter="evidence-status"><option value="all">全部状态</option>${Object.entries(statusLabels).map(([v,l])=>`<option value="${v}" ${f.status===v?'selected':''}>${l}</option>`).join('')}</select><select class="select" data-filter="evidence-module"><option value="all">全部模块</option>${modules.map(m=>`<option ${f.module===m?'selected':''}>${esc(m)}</option>`).join('')}</select><select class="select" data-filter="evidence-tech"><option value="all">全部技术</option>${state.technologies.map(t=>`<option value="${t.id}" ${f.tech===t.id?'selected':''}>${esc(t.name)}</option>`).join('')}</select><select class="select" data-filter="evidence-direction"><option value="all">全部方向</option><option value="ai" ${f.direction==='ai'?'selected':''}>AI 可迁移证据</option></select><select class="select" data-filter="evidence-sort"><option value="updated" ${f.sort==='updated'?'selected':''}>最近更新</option><option value="score" ${f.sort==='score'?'selected':''}>字段完整度</option><option value="title" ${f.sort==='title'?'selected':''}>标题</option></select></div></div></div>
    ${rows.length?`<div class="evidence-grid">${rows.map(e=>`<article class="evidence-card card"><div class="evidence-card-head"><span class="project-symbol">${esc(e.id.slice(-2))}</span><div class="evidence-card-title grow"><h3>${esc(e.title)}</h3><p>${esc(e.module)} · ${esc(e.type)} · ${esc(e.updatedAt)}</p></div><div class="score-ring" style="--score:${evidenceFieldScore(e)}"><span>${evidenceFieldScore(e)}</span></div></div><div class="row wrap" style="margin-bottom:10px">${badge(statusLabels[e.status],statusClass[e.status])}${badge(e.boundary==='branch_only'?'不能外推到 main 已上线':'已有 main 证据',e.boundary==='branch_only'?'red':'green')}</div><p class="evidence-summary">${esc(e.supports)}</p><div class="evidence-path">${esc(e.path)}</div><div class="risk-note"><strong>不能证明：</strong>${esc(e.limits)}</div><div class="evidence-card-foot"><span class="evidence-date mono">${esc(e.sha.slice(0,8))} · ${esc(e.branch)}</span><div class="row"><button class="icon-button" data-action="copy-evidence" data-id="${e.id}" aria-label="复制证据">${icon('copy')}</button><button class="icon-button" data-action="archive-evidence" data-id="${e.id}" aria-label="归档证据">${icon('database')}</button><button class="button button-small button-quiet" data-action="open-evidence" data-id="${e.id}">详情</button></div></div></article>`).join('')}</div>`:empty('没有匹配的证据','调整筛选条件，或创建一张新的证据卡。')}`;
}

function githubView() {
  const r = state.repo;
  const stages = [['branchImplemented','开发分支已实现'],['prSubmitted','PR 已提交'],['prMerged','PR 已合并'],['mainContains','main 核心路径齐全'],['deployed','已部署'],['inUse','已投入使用']];
  const actions = `<button class="button button-quiet" data-action="edit-github">${icon('edit')}手动更新</button><button class="button button-dark" data-action="refresh-github">${icon('refresh')}重新核实</button>`;
  const subtitle = `六个状态逐项核实，不自动等同。最后核实：${dateLabel(r.lastVerified)} ${r.live?'· 公开 API 实时结果':'· 手动/静态快照'}。`;
  return `${pageHeading('GITHUB TRACKING','GitHub 开发状态',subtitle,actions)}
    <div class="fact-banner">${icon('alert')}<div><strong>当前结论：PR #1 ${r.pr.merged?'已合并':'未合并'}，main ${r.stages.mainContains?'核心实现路径齐全':'核心实现路径不齐全'}</strong><p>PR 存在、开发分支有代码、CI 成功，都不能替代“已部署”和“已投入使用”的证据。</p></div></div>
    <section class="grid-3"><article class="card branch-card"><div class="row-between"><strong>main</strong>${badge(r.stages.mainContains?'核心路径齐全':'核心路径不齐全',r.stages.mainContains?'green':'coral')}</div><p class="small muted">${esc(r.main.note)}</p><div class="sha">${esc(r.main.sha)}</div></article><article class="card branch-card"><div class="row-between"><strong class="mono">${esc(r.branch.name)}</strong>${badge('开发分支','blue')}</div><p class="small muted">完整源码、测试与验证文档所在分支</p><div class="sha">${esc(r.branch.sha)}</div></article><article class="card branch-card"><div class="row-between"><strong>PR #${r.pr.number}</strong>${badge(r.pr.merged?'已合并':r.pr.state==='open'?'开放中':'已关闭',r.pr.merged?'green':'coral')}</div><p class="small muted">${esc(r.pr.title)}</p><div class="sha">${r.pr.changedFiles} files · +${r.pr.additions} / -${r.pr.deletions}</div><a class="text-link" href="${r.pr.url}" target="_blank" rel="noreferrer">打开 PR ${icon('external')}</a></article></section>
    <section class="section-block grid-2"><article class="card"><div class="card-header"><h2 class="card-title">发布证据链路</h2></div><div class="card-body"><div class="timeline">${stages.map(([key,label],i)=>{const done=!!r.stages[key];const current=done&&!stages[i+1]?.[0]||!done&&stages.slice(0,i).every(([k])=>r.stages[k]);return `<div class="timeline-item ${done?'done':''} ${current?'current':''}"><span class="timeline-dot">${done?'✓':i+1}</span><div class="timeline-content"><strong>${label}</strong><p>${done?(key==='prMerged'?'需以 GitHub merged 字段为准':key==='deployed'?'需部署记录':key==='inUse'?'需真实使用证据':'已有对应证据'):'当前没有足够证据，不得对外宣称'}</p></div></div>`}).join('')}</div></div></article><article class="card"><div class="card-header"><h2 class="card-title">CI 与验证</h2><span class="card-kicker">head SHA Checks</span></div><div class="card-body stack"><div class="kv-item"><span>查询结果</span><strong>${esc(r.checks)}</strong></div><div class="kv-item"><span>仓库验证文档</span><strong>295 个测试方法；SQLite / PostgreSQL 分组</strong></div><div class="kv-item"><span>本机复跑</span><strong style="color:var(--coral-text)">待补充：命令、环境、日志与失败边界</strong></div><p class="tiny muted">公开 CI 成功证明当前提交的检查通过，不证明生产容量或真实业务收益。</p></div></article></section>`;
}

function skillsView() {
  const f = filters.skills;
  const categories = [...new Set(state.technologies.map(t=>t.category))];
  const rows = state.technologies.filter(t=>(!f.q||`${t.name}${t.notes}`.toLowerCase().includes(f.q.toLowerCase()))&&(f.category==='all'||t.category===f.category)&&(f.erp==='all'||t.erpStatus===f.erp));
  return `${pageHeading('CAPABILITY MATRIX','技术栈与能力矩阵','ERP 证据状态与个人掌握状态分开记录，不把其他项目经历自动归入 ERP。',`<button class="button button-dark" data-action="add-tech">${icon('plus')}添加技术</button>`)}
    <div class="card" style="padding:13px;margin-bottom:16px"><div class="toolbar" style="margin:0"><label class="search-box">${icon('search')}<input id="skillSearch" value="${esc(f.q)}" placeholder="搜索技术…"></label><select class="select" data-filter="skill-category"><option value="all">全部分类</option>${categories.map(c=>`<option ${f.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select><select class="select" data-filter="skill-erp"><option value="all">全部 ERP 状态</option>${Object.entries(erpStatusLabels).map(([v,l])=>`<option value="${v}" ${f.erp===v?'selected':''}>${l}</option>`).join('')}</select></div></div>
    <div class="card"><div class="card-header"><h2 class="card-title">能力明细</h2><span class="card-kicker">${rows.length} 项</span></div><div class="card-body"><div class="skill-row tiny muted"><strong>技术 / 分类</strong><span>ERP 证据状态</span><span>个人掌握状态</span><span>证据</span><span>备注</span></div>${rows.map(t=>`<div class="skill-row"><div class="skill-name"><strong>${esc(t.name)}</strong><small>${esc(t.category)}</small></div><select data-action="update-tech" data-id="${t.id}" data-field="erpStatus" disabled title="ERP 状态由关联证据自动计算">${Object.entries(erpStatusLabels).map(([v,l])=>`<option value="${v}" ${t.erpStatus===v?'selected':''}>${l}</option>`).join('')}</select><select data-action="update-tech" data-id="${t.id}" data-field="personalStatus">${Object.entries(personalLabels).map(([v,l])=>`<option value="${v}" ${t.personalStatus===v?'selected':''}>${l}</option>`).join('')}</select><div class="row wrap">${(t.evidenceIds||[]).slice(0,2).map(id=>`<button class="text-link mono" data-action="open-evidence" data-id="${id}">${id}</button>`).join('')||'<span class="tiny muted">无</span>'}</div><span class="tiny muted">${esc(t.notes||'')}</span></div>`).join('')}</div></div>`;
}

const resumeSections = [
  ['positioning','个人定位'],['intent','求职意向'],['projectIntro','项目介绍'],['highlights','项目亮点'],['techStack','技术栈排序'],['projectExperience','简历项目经历'],['boss','BOSS 招呼语'],['intro30','30 秒自我介绍'],['intro60','1 分钟自我介绍'],['intro180','3 分钟自我介绍'],['projectPitch','面试项目讲述']
];
function resumeView() {
  const dir = state.preferences.direction;
  const content = state.resume[dir];
  const locked = !!state.resumeLocks[dir]?.[activeResumeSection];
  const risks = factCheck(content[activeResumeSection] || '');
  const versions = state.resumeVersions.filter(v=>v.direction===dir).slice().reverse();
  return `${pageHeading('RESUME STUDIO','简历与求职话术',`当前编辑：${dir==='ai'?'AI 应用':'中文全栈'} · 两套内容共享证据库，但表达重点不同。`,`<button class="button button-quiet" data-action="export-resume">${icon('download')}导出 Markdown</button><button class="button button-dark" data-action="save-resume-version">${icon('save')}保存版本</button>`)}
    <div class="resume-layout"><aside class="card resume-nav">${resumeSections.map(([key,label])=>`<button class="${activeResumeSection===key?'active':''}" data-action="resume-section" data-section="${key}">${label}${state.resumeLocks[dir]?.[key]?' · 已锁':''}</button>`).join('')}</aside>
      <article class="card"><div class="card-header"><h2 class="card-title">${icon('edit')}${resumeSections.find(s=>s[0]===activeResumeSection)[1]}</h2><div class="row"><select class="select" id="evidenceInsertSelect"><option value="">选择证据引用</option>${state.evidence.filter(e=>!e.archived).map(e=>`<option value="${e.id}">${e.id} · ${esc(e.title)}</option>`).join('')}</select><button class="button button-small button-quiet" data-action="insert-evidence">插入</button><button class="button button-small button-quiet" data-action="toggle-lock">${icon(locked?'lock':'unlock')}${locked?'解锁':'锁定'}</button><button class="button button-small button-quiet" data-action="copy-resume-section">${icon('copy')}复制</button></div></div><div class="card-body"><div class="editor-field ${locked?'locked':''}"><textarea id="resumeEditor" data-field="${activeResumeSection}" ${locked?'disabled':''} placeholder="在这里编辑…">${esc(content[activeResumeSection]||'')}</textarea><div class="row-between tiny muted"><span>${String(content[activeResumeSection]||'').length} 字 · 自动保存到本机</span><span>证据引用格式：[证据 E001]</span></div></div><div class="fact-banner" style="margin:0">${icon('shield')}<div><strong>事实风险检查不会覆盖你的文案</strong><p>系统只提示风险并保留原始证据。锁定段落不会被方向切换或版本恢复修改。</p></div></div></div></article>
      <aside class="stack resume-aside"><article class="card"><div class="card-header"><h2 class="card-title">事实核验</h2><span class="card-kicker">${risks.length} 项提示</span></div><div class="card-body"><div class="risk-list" id="riskPanel">${riskHTML(risks)}</div></div></article><article class="card"><div class="card-header"><h2 class="card-title">版本历史</h2><button class="text-link" data-action="compare-versions">对比</button></div><div class="card-body">${versions.length?versions.slice(0,6).map(v=>`<div class="version-item"><div class="row-between"><strong>${esc(v.label)}</strong><button class="text-link" data-action="restore-version" data-id="${v.id}">恢复</button></div><small>${dateLabel(v.createdAt)} · ${Object.values(v.content||{}).join('').length} 字</small></div>`).join(''):'<p class="muted small">还没有版本。编辑后点击“保存版本”。</p>'}</div></article></aside>
    </div>`;
}
function riskHTML(risks) {
  if (!risks.length) return `<div class="risk-item ok">未发现明显事实风险。仍建议人工核对个人贡献与证据边界。</div>`;
  return risks.map(r=>`<div class="risk-item ${r.level==='warn'?'warn':''}"><strong>${esc(r.title)}</strong><br>${esc(r.detail)}</div>`).join('');
}
function factCheck(text) {
  const risks = [];
  if (!text) return risks;
  const clauses = String(text).split(/[；;。\n，,]+|(?:但是|然而|不过|但)/).map(s=>s.trim()).filter(Boolean);
  const negated = clause => /(没有|未曾|尚未|未(?!来)|并无|无|不是|并非|从不|不会|不支持|不含|不包含|缺乏)/.test(clause);
  const planned = clause => /(计划|打算|希望|将要|准备|正在|拟|目标|学习|补充|求职方向|求职意向|目标岗位|应聘岗位|职业方向)/.test(clause);
  const positive = clauses.filter(clause => !negated(clause) && !planned(clause));
  const hasClaim = regex => positive.some(clause => regex.test(clause));
  if (hasClaim(/main\s*(已)?上线|已合并\s*main|主分支.*上线/i) && !(state.repo.stages.mainContains && state.repo.stages.deployed)) risks.push({title:'main / 上线边界',detail:`PR #1 当前${state.repo.pr.merged?'已合并':'未合并'}，main ${state.repo.stages.mainContains?'已包含全部核心实现路径':'未包含全部核心实现路径'}。请区分开发分支、main 与生产部署。`,level:'high'});
  if (hasClaim(/PR\s*#?1?\s*(已|已经)?合并/i) && !state.repo.pr.merged) risks.push({title:'PR 合并状态',detail:'PR 创建或开放不等于已合并。请以 GitHub merged 字段为准。',level:'high'});
  const aiClaim = /(已|已经|完成|实现|使用|集成|引入|应用|接入|搭建|构建).{0,16}(RAG|Agent|Tool Calling|大模型|LangChain|LangGraph)|(RAG|Agent|Tool Calling|大模型|LangChain|LangGraph).{0,12}(已|已经)?(集成|接入|使用|落地)|(RAG|Agent|Tool Calling|大模型|LangChain|LangGraph).{0,12}(已|已经)应用/i;
  if (hasClaim(aiClaim)) risks.push({title:'AI 能力外推',detail:'ERP 仓库未发现 RAG、Agent 或大模型集成代码，不能把 ERP 描述为 AI 项目。',level:'high'});
  const deployClaim = /(?:已|已经)?正式(?:上线|部署|投产)|(?:已|已经)(?:上线|部署|投产|投入使用)|(?:部署|上线|投产|投入使用)(?:到|至|于)?(?:生产|线上|正式)|(?:生产|线上)(?:环境)?(?:中)?(?:已|已经)?(?:部署|上线|使用|运行)|(?:部署|上线)(?:到|至|于)?生产/i;
  if (hasClaim(deployClaim) && !state.repo.stages.deployed) risks.push({title:'部署证据缺失',detail:'仓库只有 Docker 配置，没有当前提交的生产部署证据。请补充部署记录或删除该表述。',level:'high'});
  if (hasClaim(/高并发|QPS|万级用户|响应时间.*(提升|降低)|性能.*\d+%/i)) risks.push({title:'性能或规模指标',detail:'没有真实测量数据，不得虚构 QPS、用户量或性能百分比。',level:'high'});
  const refs=[...text.matchAll(/\[证据\s+(E[\w-]+)\]/g)].map(match=>match[1]);
  refs.forEach(id=>{
    const evidence=state.evidence.find(e=>e.id===id);
    if(!evidence)risks.push({title:'证据引用不存在',detail:`[证据 ${id}] 在证据中心没有对应记录，请删除或更正引用。`,level:'high'});
    else if(evidence.archived||evidence.status!=='proven')risks.push({title:'证据尚未验证',detail:`[证据 ${id}] 已归档或尚未验证，不能作为已证实事实引用。`,level:'warn'});
  });
  if (/精通|专家级|深度掌握/.test(text)) risks.push({title:'掌握程度表述',detail:'“精通”缺少可验证标准，建议改为具体技术、实践范围和证据。',level:'warn'});
  if (/我(独立)?(负责|完成|实现)了?/.test(text)) risks.push({title:'个人贡献声明',detail:'请补充个人贡献边界和代码证据，避免把团队项目写成独立完成。',level:'warn'});
  if (hasClaim(/商业价值|营收|客户量|实际收益/)) risks.push({title:'商业成果证据',detail:'仓库声明不以内容声称真实客户规模或商业落地效果。',level:'high'});
  if (hasClaim(/(实习|上一家|其他项目|外包).*(ERP|项目)|(ERP|项目).*(实习|上一家|其他项目|外包)/)) risks.push({title:'项目归属边界',detail:'请确认描述的是哪个项目，避免把其他项目经历归入 ERP。',level:'warn'});
  const mismatchedStack = /(?<![A-Za-z])(?:Java|Spring|Vue|React|Redis)(?![A-Za-z])/i;
  if (positive.some(clause => mismatchedStack.test(clause) && /ERP|项目/.test(clause))) risks.push({title:'技术栈不匹配',detail:'ERP 实际使用 Python/Django、模板与原生 JavaScript，未发现 Java/Spring/Vue/React/Redis 证据。',level:'high'});
  return risks;
}

function interviewView() {
  const f = filters.questions;
  const categories = [...new Set(state.questions.map(q=>q.category))];
  const rows = state.questions.filter(q=>(!f.q||`${q.title}${q.tags.join('')}`.toLowerCase().includes(f.q.toLowerCase()))&&(f.category==='all'||q.category===f.category));
  const q = state.questions.find(q=>q.id===activeQuestionId) || state.questions[0];
  const answer = state.interviewDrafts?.[q.id] || '';
  return `${pageHeading('INTERVIEW STUDIO','面试训练','基于可用规则给出结构化反馈；参考答案与 ERP 证据保持可追溯。',`<button class="button button-quiet" data-action="go" data-view="mistakes">${icon('book')}错题复盘</button><button class="button button-dark" data-action="add-mistake" data-id="${q.id}">${icon('plus')}记录错题</button>`)}
    <div class="interview-layout"><aside class="question-panel card"><div class="question-panel-head"><h2>题库</h2><p>${state.questions.length} 题 · ${new Set(state.attempts.map(a=>a.questionId)).size} 题已练习</p></div><div class="card-body" style="padding:10px"><label class="search-box" style="margin-bottom:8px">${icon('search')}<input id="questionSearch" value="${esc(f.q)}" placeholder="搜索题目或标签…"></label><select class="select" style="width:100%;margin-bottom:8px" data-filter="question-category"><option value="all">全部分类</option>${categories.map(c=>`<option ${f.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select></div><div class="question-list">${rows.map(item=>`<button class="question-item ${item.id===q.id?'active':''}" data-action="select-question" data-id="${item.id}"><span class="question-index">${item.id.slice(-3)}</span><span><strong>${esc(item.title)}</strong><small>${esc(item.category)} · ${state.attempts.some(a=>a.questionId===item.id)?'已练习':'未练习'}</small></span></button>`).join('')}</div></aside>
      <div class="stack"><article class="prompt-card"><div class="prompt-top">${tag(q.category,'tag-dark')}<span class="prompt-difficulty">${esc(q.difficulty)} · 建议 2 分钟</span></div><h2>${esc(q.title)}</h2><div class="skill-list">${q.tags.map(t=>tag(t)).join('')}${(q.evidenceIds||[]).map(id=>`<button class="text-link" style="color:var(--accent)" data-action="open-evidence" data-id="${id}">${id}</button>`).join('')}</div><div class="timer-row"><div class="timer-display">${icon('clock')}<div><div class="timer-value" id="timerValue">${formatTime(timerSeconds)}</div><div class="timer-label">${timerRunning?'正在计时':'准备好后开始'}</div></div></div><div class="timer-actions"><button class="button" data-action="toggle-timer">${icon(timerRunning?'pause':'play')}${timerRunning?'暂停':'开始'}</button><button class="button button-quiet" data-action="reset-timer">${icon('reset')}重置</button></div></div></article>
      <article class="card answer-card"><div class="card-header"><h2 class="card-title">${icon('edit')}我的回答</h2><span class="card-kicker">自动保存草稿</span></div><div class="card-body"><textarea id="interviewAnswer" data-question="${q.id}" placeholder="先写要点，再口头表达。建议覆盖背景、行动、结果与证据边界…">${esc(answer)}</textarea><div class="answer-meta"><span id="answerCount">${answer.length} 字</span><div class="row"><button class="button button-quiet button-small" data-action="toggle-reference">${showReference?'隐藏':'查看'}参考答案</button><button class="button button-accent button-small" data-action="submit-attempt">${icon('check')}保存作答与反馈</button></div></div></div></article>
      ${showReference?`<article class="card"><div class="card-header"><h2 class="card-title">参考答案 / 回答要点</h2></div><div class="card-body"><div class="reference-answer">${esc(q.reference)}</div></div></article>`:''}
      <article class="card"><div class="card-header"><h2 class="card-title">最近一次反馈</h2></div><div class="card-body">${latestAttempt(q.id)?attemptHTML(latestAttempt(q.id)):'<p class="muted small">保存作答后生成结构化反馈。</p>'}</div></article></div></div>`;
}
function latestAttempt(qid) { return state.attempts.filter(a=>a.questionId===qid).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))[0]; }
function attemptHTML(a) { return `<div class="row-between"><strong class="small">规则反馈 ${a.score} 分</strong><span class="tiny muted">${dateLabel(a.createdAt)}</span></div><div class="feedback-grid" style="margin-top:10px"><div class="feedback-dimension"><span>结构</span><strong>${a.structure}</strong></div><div class="feedback-dimension"><span>具体性</span><strong>${a.specificity}</strong></div><div class="feedback-dimension"><span>证据意识</span><strong>${a.evidence}</strong></div></div><ul class="feedback-list">${a.tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`; }
function formatTime(s) { return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`; }

function mistakesView() {
  const f = filters.mistakes;
  const rows = state.mistakes.filter(m=>(!f.q||`${m.title}${m.note}`.toLowerCase().includes(f.q.toLowerCase()))&&(f.status==='all'||m.status===f.status)&&(f.mastery==='all'||m.mastery===f.mastery));
  return `${pageHeading('MISTAKE REVIEW','错题复盘','把错误知识点转成下一次复习任务，记录掌握程度与复习次数。',`<button class="button button-dark" data-action="add-mistake">${icon('plus')}添加错题</button>`)}
    <div class="card" style="padding:13px;margin-bottom:16px"><div class="toolbar" style="margin:0"><label class="search-box">${icon('search')}<input id="mistakeSearch" value="${esc(f.q)}" placeholder="搜索错题…"></label><select class="select" data-filter="mistake-status"><option value="all">全部状态</option>${[['new','待复习'],['reviewing','复习中'],['mastered','已掌握']].map(([v,l])=>`<option value="${v}" ${f.status===v?'selected':''}>${l}</option>`).join('')}</select><select class="select" data-filter="mistake-mastery"><option value="all">全部掌握度</option>${['低','中','高'].map(v=>`<option ${f.mastery===v?'selected':''}>${v}</option>`).join('')}</select></div></div>
    ${rows.length?`<div class="grid-2">${rows.map(m=>`<article class="card mistake-card"><div class="row-between"><span class="tiny muted">${esc(m.category||'未分类')}</span>${badge({new:'待复习',reviewing:'复习中',mastered:'已掌握'}[m.status],m.status==='mastered'?'green':'coral')}</div><h3 style="margin-top:10px">${esc(m.title)}</h3><p>${esc(m.note||'暂无笔记')}</p><div class="kv-grid" style="margin:12px 0"><div class="kv-item"><span>掌握度</span><select class="select" data-action="update-mistake" data-id="${m.id}" data-field="mastery">${['低','中','高'].map(v=>`<option ${m.mastery===v?'selected':''}>${v}</option>`).join('')}</select></div><div class="kv-item"><span>复习次数</span><strong>${m.reviewCount||0}</strong></div><div class="kv-item"><span>最后复习</span><strong>${dateLabel(m.lastReview)}</strong></div><div class="kv-item"><span>下次复习</span><strong>${dateLabel(m.nextReview)}</strong></div></div><div class="review-actions"><button class="button button-small button-accent" data-action="review-mistake" data-id="${m.id}">${icon('check')}完成一次复习</button><button class="button button-small button-quiet" data-action="mistake-to-learning" data-id="${m.id}">${icon('plus')}转为成长任务</button><button class="button button-small button-quiet" data-action="edit-mistake" data-id="${m.id}">编辑</button><button class="icon-button" data-action="delete-mistake" data-id="${m.id}">${icon('trash')}</button></div></article>`).join('')}</div>`:empty('还没有错题','完成面试题后点击“记录错题”，或手动添加。')}`;
}

function growthView() {
  const dir = state.preferences.direction;
  const tasks = state.learningTasks.filter(t=>t.direction==='both'||t.direction===dir);
  const gaps = state.technologies.filter(t=>['none','config'].includes(t.erpStatus) && (dir==='ai'?['langchain','langgraph','rag','agent','llm'].includes(t.id):['java','spring','vue','react','docker'].includes(t.id)));
  const plans = (state.plans||[]).filter(p=>p.direction===dir);
  return `${pageHeading('GROWTH ROADMAP','求职决策与成长规划','学习时间均为主观估计；计划可保存多个版本长期比较。',`<button class="button button-quiet" data-action="add-learning">${icon('plus')}添加任务</button><button class="button button-dark" data-action="save-plan">${icon('save')}保存当前方案</button>`)}
    <section class="grid-3"><article class="card plan-card"><span class="tiny muted">已有证据支持</span><h3>${directionCoverage(dir).proven} / ${directionCoverage(dir).total} 维度</h3><p class="small muted">当前方向下，已有代码、测试或文档证据覆盖的能力维度。</p></article><article class="card plan-card"><span class="tiny muted">可迁移工程能力</span><h3>Python · 事务 · 权限 · 测试</h3><p class="small muted">来自 ERP，但不能自动等同于 AI 或 Java 项目经验。</p></article><article class="card plan-card"><span class="tiny muted">高优先级缺口</span><h3>${gaps.length} 项候选技术</h3><p class="small muted">${gaps.slice(0,4).map(g=>g.name).join('、')||'暂无'}</p></article></section>
    <section class="section-block grid-2"><article class="card"><div class="card-header"><h2 class="card-title">当前学习任务</h2><span class="card-kicker">${tasks.length} 项</span></div><div class="card-body">${tasks.map(t=>`<div class="plan-task"><input class="check" type="checkbox" data-action="toggle-learning" data-id="${t.id}" ${t.status==='done'?'checked':''}><div><strong>${esc(t.title)}</strong><small>${esc(t.priority)}优先级 · 主观估计 ${t.estimate} 小时 · ${esc(t.note||'')}</small></div><button class="icon-button" data-action="delete-learning" data-id="${t.id}">${icon('trash')}</button></div>`).join('')||'<p class="muted small">暂无任务。</p>'}</div></article><article class="card"><div class="card-header"><h2 class="card-title">已保存方案</h2><span class="card-kicker">${plans.length} 个版本</span></div><div class="card-body">${plans.length?plans.slice().reverse().map(p=>`<div class="version-item"><div class="row-between"><strong>${esc(p.label)}</strong><button class="text-link" data-action="restore-plan" data-id="${p.id}">恢复</button></div><small>${dateLabel(p.createdAt)} · ${p.taskIds.length} 项任务</small></div>`).join(''):'<p class="muted small">保存当前方案后，可随时比较或恢复。</p>'}</div></article></section>`;
}

function dataView() {
  const size = new Blob([JSON.stringify(state)]).size;
  const recovery = storageRecoveryWarning ? `<div class="fact-banner" style="margin-bottom:16px">${icon('alert')}<div><strong>本机数据恢复提醒</strong><p>${esc(storageRecoveryWarning)}</p></div></div>` : '';
  const saveWarning = storageWriteFailed ? `<div class="fact-banner" style="margin-bottom:16px">${icon('alert')}<div><strong>存在未保存修改</strong><p>浏览器存储写入失败。请立即导出 JSON 备份，不要在未备份前重置或关闭页面。</p></div></div>` : '';
  return `${pageHeading('DATA & BACKUP','数据管理','当前使用浏览器 localStorage，仅本机、未云端同步；请定期导出 JSON 备份。','')}
    ${recovery}${saveWarning}
    <section class="grid-3"><article class="card data-card"><h3>${icon('database')} 存储状态</h3><p>当前数据约 ${(size/1024).toFixed(1)} KB，保存在本机浏览器，仅本机、未云端同步。清除站点数据、更换浏览器或设备后不会自动同步。</p><div class="kv-item"><span>最后保存</span><strong>${dateLabel(state.meta.updatedAt)}</strong></div></article><article class="card data-card"><h3>${icon('download')}导出</h3><p>JSON 用于完整备份与恢复；Markdown 用于简历与证据审阅；CSV 用于岗位和证据表格。</p><div class="row wrap"><button class="button button-dark button-small" data-action="export-json">JSON</button><button class="button button-quiet button-small" data-action="export-markdown">Markdown</button><button class="button button-quiet button-small" data-action="export-csv">CSV</button></div></article><article class="card data-card"><h3>${icon('upload')}导入 / 恢复</h3><p>只接受本工作台导出的 JSON。导入前会验证完整结构、自动备份当前数据，再替换本地数据。</p><input type="file" id="importFile" accept="application/json,.json" class="hidden"><button class="button button-quiet button-small" data-action="choose-import">选择 JSON 文件</button><textarea class="import-area" id="importText" style="margin-top:10px" placeholder="或粘贴 JSON…"></textarea><button class="button button-dark button-small" style="margin-top:8px" data-action="import-json">验证并导入</button></article></section>
    <section class="section-block card"><div class="card-header"><h2 class="card-title">事实与数据边界</h2></div><div class="card-body grid-2"><div><strong class="small">仓库事实</strong><p class="small muted">种子证据来自公开仓库 README、源码、PR、Checks 与验证文档。重新核实会更新 GitHub 状态，但不会自动改写你的简历文案。</p></div><div><strong class="small">用户输入</strong><p class="small muted">岗位、JD、个人贡献、话术与错题由你维护。系统保留风险提示，不会未经允许覆盖已保存内容。</p></div><div><strong class="small">评分规则</strong><p class="small muted">证据覆盖按固定维度计算；字段完整度按来源、分支、SHA、验证、结果、结论、边界和日期八项计算。两者都不是主观能力分数。</p></div><div><strong class="small">危险操作</strong><p class="small muted">重置会清除本机所有编辑数据。执行前请先导出 JSON。</p><button class="button button-danger button-small" data-action="reset-data">重置全部本地数据</button></div></div></section>`;
}

function openModal(content, labelId) {
  lastFocused = document.activeElement;
  $('#modalRoot').innerHTML = `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="${labelId}" data-modal-content>${content}</section></div>`;
  document.body.style.overflow = 'hidden';
  setTimeout(()=>$('.modal input, .modal textarea, .modal select, .modal button')?.focus(),30);
}
function closeModal() { $('#modalRoot').innerHTML=''; document.body.style.overflow=''; lastFocused?.focus?.(); }
function openDrawer(content) {
  lastFocused = document.activeElement;
  $('#drawerRoot').innerHTML = `<div class="drawer-backdrop" data-action="close-drawer"><section class="drawer" role="dialog" aria-modal="true" aria-label="详情" data-drawer-content>${content}</section></div>`;
  document.body.style.overflow='hidden'; setTimeout(()=>$('.drawer .icon-button')?.focus(),30);
}
function closeDrawer() { $('#drawerRoot').innerHTML=''; document.body.style.overflow=''; lastFocused?.focus?.(); }

function jobModal(job) {
  const j = job || { company:'', role:'', size:'中小', cities:[], direction:state.preferences.direction, type:'internship', salaryAmount:'', salaryUnit:'month', salarySource:'jd', jdText:'', techStack:'', education:'', experience:'', arrival:'', url:'', source:'', publishedAt:'', stage:'saved', difficulty:'中', match:null, next:'', notes:'' };
  openModal(`<form id="jobForm" data-id="${j.id||''}"><div class="modal-head"><div><h2 id="jobFormTitle">${j.id?'编辑岗位':'添加岗位'}</h2><p>薪资单位与来源必须明确，正式岗位月薪低于 7K 会出现提示。</p></div><button type="button" class="icon-button" data-action="close-modal">${icon('close')}</button></div><div class="modal-body"><div class="form-grid"><div class="form-field"><label>公司名称 *</label><input name="company" required value="${esc(j.company)}"></div><div class="form-field"><label>岗位名称 *</label><input name="role" required value="${esc(j.role)}"></div><div class="form-field"><label>公司规模</label><select name="size">${['初创','中小','大型'].map(v=>`<option ${j.size===v?'selected':''}>${v}</option>`).join('')}</select></div><div class="form-field"><label>岗位方向</label><select name="direction"><option value="fullstack" ${j.direction==='fullstack'?'selected':''}>中文全栈</option><option value="ai" ${j.direction==='ai'?'selected':''}>AI 应用</option></select></div><div class="form-field full"><label>目标城市（可多选）</label><div class="checkbox-grid">${state.profile.cities.map(c=>`<label class="checkbox-chip"><input type="checkbox" name="cities" value="${c}" ${j.cities.includes(c)?'checked':''}>${c}</label>`).join('')}</div></div><div class="form-field"><label>岗位类型</label><select name="type" id="jobType"><option value="internship" ${j.type==='internship'?'selected':''}>实习</option><option value="formal" ${j.type==='formal'?'selected':''}>正式岗位</option></select></div><div class="form-field"><label>投递状态</label><select name="stage">${Object.entries(jobStatus).map(([v,l])=>`<option value="${v}" ${j.stage===v?'selected':''}>${l}</option>`).join('')}</select></div><div class="form-field"><label>薪资数值（月薪填 K，日薪填元）</label><input name="salaryAmount" type="number" min="0" step="0.1" value="${esc(j.salaryAmount)}"></div><div class="form-field"><label>薪资单位</label><select name="salaryUnit" id="jobSalaryUnit"><option value="day" ${j.salaryUnit==='day'?'selected':''} ${j.type==='formal'?'disabled':''}>实习日薪</option><option value="month" ${j.salaryUnit==='month'?'selected':''}>月薪</option></select><small class="tiny muted" id="salaryUnitHint">${j.type==='formal'?'正式岗位仅支持月薪；已有异常记录请手动调整，不会自动改写。':'实习可选择日薪或月薪。'}</small></div><div class="form-field"><label>薪资来源</label><select name="salarySource">${Object.entries(salarySourceLabels).map(([v,l])=>`<option value="${v}" ${j.salarySource===v?'selected':''}>${l}</option>`).join('')}</select></div><div class="form-field"><label>个人匹配度（主观）</label><input name="match" type="number" min="0" max="100" value="${j.match??''}"></div><div class="form-field"><label>现实难度</label><select name="difficulty">${['低','中','高'].map(v=>`<option ${j.difficulty===v?'selected':''}>${v}</option>`).join('')}</select></div><div class="form-field"><label>学历要求</label><input name="education" value="${esc(j.education)}"></div><div class="form-field"><label>工作经验要求</label><input name="experience" value="${esc(j.experience)}"></div><div class="form-field"><label>到岗时间</label><input name="arrival" value="${esc(j.arrival)}"></div><div class="form-field"><label>下一步行动</label><input name="next" value="${esc(j.next)}"></div><div class="form-field"><label>岗位链接</label><input name="url" type="url" value="${esc(j.url)}"></div><div class="form-field"><label>来源</label><input name="source" value="${esc(j.source)}"></div><div class="form-field"><label>发布日期</label><input name="publishedAt" type="date" value="${esc(j.publishedAt)}"></div><div class="form-field full"><label>技术栈要求</label><input name="techStack" value="${esc(j.techStack)}"></div><div class="form-field full"><label>JD 原文</label><textarea name="jdText" style="min-height:120px">${esc(j.jdText)}</textarea></div><div class="form-field full"><label>备注</label><textarea name="notes">${esc(j.notes)}</textarea></div></div></div><div class="modal-foot"><button type="button" class="button button-quiet" data-action="close-modal">取消</button><button class="button button-dark" type="submit">保存岗位</button></div></form>`,'jobFormTitle');
}

function evidenceModal(e) {
  const item = e || { title:'', module:'', type:'源码', status:'pending', boundary:'branch_only', path:'', branch:window.REPO_CONST.BRANCH, sha:window.REPO_CONST.SHA, pr:window.REPO_CONST.PR_URL, verification:'', result:'', supports:'', limits:'', techIds:[], updatedAt:dateLabel(new Date()) };
  openModal(`<form id="evidenceForm" data-id="${item.id||''}"><div class="modal-head"><div><h2 id="evidenceFormTitle">${item.id?'编辑证据卡':'创建证据卡'}</h2><p>明确来源、分支、提交、验证结果和不能证明的内容。</p></div><button type="button" class="icon-button" data-action="close-modal">${icon('close')}</button></div><div class="modal-body"><div class="form-grid"><div class="form-field full"><label>证据标题 *</label><input name="title" required value="${esc(item.title)}"></div><div class="form-field"><label>所属模块</label><input name="module" value="${esc(item.module)}"></div><div class="form-field"><label>证据类型</label><select name="type">${['源码','测试','文档','CI','截图','日志','配置','源码 + 测试','文档 + CI','源码 + 配置'].map(v=>`<option ${item.type===v?'selected':''}>${v}</option>`).join('')}</select></div><div class="form-field"><label>证据状态</label><select name="status">${Object.entries(statusLabels).map(([v,l])=>`<option value="${v}" ${item.status===v?'selected':''}>${l}</option>`).join('')}</select></div><div class="form-field"><label>main 边界</label><select name="boundary"><option value="branch_only" ${item.boundary==='branch_only'?'selected':''}>不能外推到 main 已上线</option><option value="main" ${item.boundary==='main'?'selected':''}>已有 main 证据</option></select></div><div class="form-field full"><label>文件路径 / 行号 *</label><input name="path" required value="${esc(item.path)}" placeholder="erp/services/workflows.py:10-31"></div><div class="form-field"><label>分支</label><input name="branch" value="${esc(item.branch)}"></div><div class="form-field"><label>Commit SHA</label><input name="sha" value="${esc(item.sha)}"></div><div class="form-field full"><label>PR 链接</label><input name="pr" value="${esc(item.pr)}"></div><div class="form-field full"><label>验证命令 / 方式</label><textarea name="verification">${esc(item.verification)}</textarea></div><div class="form-field full"><label>验证结果</label><textarea name="result">${esc(item.result)}</textarea></div><div class="form-field full"><label>证据支持的具体结论 *</label><textarea name="supports" required>${esc(item.supports)}</textarea></div><div class="form-field full"><label>证据不能证明的内容 *</label><textarea name="limits" required>${esc(item.limits)}</textarea></div><div class="form-field full"><label>关联技术 ID</label><input name="techIds" value="${esc((item.techIds||[]).join(','))}" placeholder="python,django,transaction"></div><div class="form-field"><label>更新日期</label><input name="updatedAt" type="date" value="${esc(item.updatedAt)}"></div></div></div><div class="modal-foot"><button type="button" class="button button-quiet" data-action="close-modal">取消</button><button class="button button-dark" type="submit">保存证据</button></div></form>`,'evidenceFormTitle');
}
function evidenceDrawer(id) {
  const e = state.evidence.find(x=>x.id===id); if(!e) return;
  const sources = sourceParts(e);
  const sourceLinks = sources.links.map(link=>`<a class="text-link" href="${esc(link.url)}" target="_blank" rel="noreferrer">${esc(link.file)}${link.range?`:${esc(link.range)}`:''} ${icon('external')}</a>`).join('');
  const sourceErrors = sources.errors.length
    ? `<p class="tiny" style="color:var(--red);margin-top:8px">以下来源无法解析，已保留原文，请手动核对：${esc(sources.errors.join('；'))}</p>`
    : '';
  openDrawer(`<div class="drawer-head"><div><h2>${esc(e.title)}</h2><p>${esc(e.id)} · ${esc(e.module)} · ${esc(e.type)}</p></div><button class="icon-button" data-action="close-drawer">${icon('close')}</button></div><div class="drawer-body"><div class="row wrap" style="margin-bottom:16px">${badge(statusLabels[e.status],statusClass[e.status])}${badge(e.boundary==='branch_only'?'不能外推到 main 已上线':'已有 main 证据',e.boundary==='branch_only'?'red':'green')}</div><div class="kv-grid" style="margin-bottom:18px"><div class="kv-item"><span>分支</span><strong class="mono">${esc(e.branch)}</strong></div><div class="kv-item"><span>Commit</span><strong class="mono">${esc(e.sha)}</strong></div><div class="kv-item"><span>更新日期</span><strong>${esc(e.updatedAt)}</strong></div><div class="kv-item"><span>字段完整度</span><strong>${evidenceFieldScore(e)} / 100</strong></div></div><div class="star-detail"><div class="star-detail-item"><span class="star-letter">源</span><div><h4>文件路径</h4><p class="mono">${esc(e.path)}</p><div class="row wrap" style="gap:8px;margin-top:8px">${sourceLinks}</div>${sourceErrors}</div></div><div class="star-detail-item"><span class="star-letter">验</span><div><h4>验证方式</h4><p>${esc(e.verification||'待补充')}</p></div></div><div class="star-detail-item"><span class="star-letter">果</span><div><h4>验证结果</h4><p>${esc(e.result||'待补充')}</p></div></div><div class="star-detail-item"><span class="star-letter">✓</span><div><h4>支持的结论</h4><p>${esc(e.supports)}</p></div></div><div class="star-detail-item"><span class="star-letter">!</span><div><h4>不能证明的内容</h4><p>${esc(e.limits)}</p></div></div></div><div class="drawer-actions"><button class="button button-dark" data-action="edit-evidence" data-id="${e.id}">${icon('edit')}编辑</button><button class="button button-quiet" data-action="copy-evidence" data-id="${e.id}">${icon('copy')}复制引用</button><button class="button button-danger" data-action="delete-evidence" data-id="${e.id}">${icon('trash')}删除</button></div></div>`);
}

function projectModal() {
  const p = state.project;
  openModal(`<form id="projectForm"><div class="modal-head"><div><h2 id="projectFormTitle">编辑项目介绍</h2><p>所有字段都应能回溯到证据；未知内容保留待补充。</p></div><button type="button" class="icon-button" data-action="close-modal">${icon('close')}</button></div><div class="modal-body"><div class="form-grid"><div class="form-field"><label>项目名称</label><input name="name" value="${esc(p.name)}"></div><div class="form-field"><label>项目定位</label><input name="positioning" value="${esc(p.positioning)}"></div><div class="form-field full"><label>解决的业务问题</label><textarea name="problem">${esc(p.problem)}</textarea></div><div class="form-field full"><label>用户角色</label><textarea name="roles">${esc(p.roles)}</textarea></div><div class="form-field"><label>开发阶段</label><input name="stage" value="${esc(p.stage)}"></div><div class="form-field"><label>当前分支</label><input name="branch" value="${esc(p.branch)}"></div><div class="form-field full"><label>main 边界</label><input name="mainStatus" value="${esc(p.mainStatus)}"></div></div></div><div class="modal-foot"><button type="button" class="button button-quiet" data-action="close-modal">取消</button><button class="button button-dark" type="submit">保存</button></div></form>`,'projectFormTitle');
}
function difficultyModal(d) {
  const item = d || { title:'', problem:'', solution:'', techs:[], contribution:'待补充', evidenceId:'' };
  openModal(`<form id="difficultyForm" data-id="${item.id||''}"><div class="modal-head"><div><h2 id="difficultyFormTitle">${item.id?'编辑技术难点':'添加技术难点'}</h2><p>只记录有代码或验证证据的问题。</p></div><button type="button" class="icon-button" data-action="close-modal">${icon('close')}</button></div><div class="modal-body"><div class="form-field"><label>标题</label><input name="title" required value="${esc(item.title)}"></div><div class="form-field"><label>问题背景与困难</label><textarea name="problem" required>${esc(item.problem)}</textarea></div><div class="form-field"><label>最终方案</label><textarea name="solution">${esc(item.solution)}</textarea></div><div class="form-field"><label>涉及技术（顿号分隔）</label><input name="techs" value="${esc((item.techs||[]).join('、'))}"></div><div class="form-field"><label>个人贡献</label><textarea name="contribution">${esc(item.contribution)}</textarea></div><div class="form-field"><label>关联证据</label><select name="evidenceId"><option value="">待关联</option>${state.evidence.map(e=>`<option value="${e.id}" ${item.evidenceId===e.id?'selected':''}>${e.id} · ${esc(e.title)}</option>`).join('')}</select></div></div><div class="modal-foot"><button type="button" class="button button-quiet" data-action="close-modal">取消</button><button class="button button-dark" type="submit">保存</button></div></form>`,'difficultyFormTitle');
}
function achievementModal() {
  openModal(`<form id="achievementForm"><div class="modal-head"><div><h2 id="achievementFormTitle">添加成果指标</h2><p>没有真实测量数据时保持“未验证”。</p></div><button type="button" class="icon-button" data-action="close-modal">${icon('close')}</button></div><div class="modal-body"><div class="form-grid"><div class="form-field full"><label>指标名称</label><input name="name" required></div><div class="form-field"><label>优化前</label><input name="before" placeholder="未验证"></div><div class="form-field"><label>优化后</label><input name="after" placeholder="未验证"></div><div class="form-field full"><label>统计口径 / 计算方法</label><textarea name="method"></textarea></div><div class="form-field full"><label>验证环境</label><input name="environment"></div><div class="form-field"><label>证据可信度</label><select name="credibility"><option>未验证</option><option>文档证据</option><option>实测</option></select></div><div class="form-field"><label>原始日志 / 报告</label><input name="source"></div></div></div><div class="modal-foot"><button type="button" class="button button-quiet" data-action="close-modal">取消</button><button class="button button-dark" type="submit">保存</button></div></form>`,'achievementFormTitle');
}
function githubModal() {
  const r = state.repo;
  openModal(`<form id="githubForm"><div class="modal-head"><div><h2 id="githubFormTitle">手动更新 GitHub 状态</h2><p>仅更新你已核实的字段，并保留核实时间。</p></div><button type="button" class="icon-button" data-action="close-modal">${icon('close')}</button></div><div class="modal-body"><div class="form-grid"><div class="form-field"><label>PR 状态</label><select name="state"><option value="open" ${r.pr.state==='open'?'selected':''}>open</option><option value="closed" ${r.pr.state==='closed'?'selected':''}>closed</option></select></div><div class="form-field"><label>是否已合并</label><select name="merged"><option value="false" ${!r.pr.merged?'selected':''}>否</option><option value="true" ${r.pr.merged?'selected':''}>是</option></select></div><div class="form-field"><label>main SHA</label><input name="mainSha" value="${esc(r.main.sha)}"></div><div class="form-field"><label>开发分支 SHA</label><input name="branchSha" value="${esc(r.branch.sha)}"></div><div class="form-field full"><label>Checks 摘要</label><input name="checks" value="${esc(r.checks)}"></div></div><div class="form-section-title">发布证据链路</div><div class="checkbox-grid">${[['branchImplemented','开发分支已实现'],['prSubmitted','PR 已提交'],['prMerged','PR 已合并'],['mainContains','main 核心路径齐全'],['deployed','已部署'],['inUse','已投入使用']].map(([k,l])=>`<label class="checkbox-chip"><input type="checkbox" name="stages" value="${k}" ${r.stages[k]?'checked':''}>${l}</label>`).join('')}</div></div><div class="modal-foot"><button type="button" class="button button-quiet" data-action="close-modal">取消</button><button class="button button-dark" type="submit">保存核实结果</button></div></form>`,'githubFormTitle');
}
function mistakeModal(m, useActive = true) {
  const questionId=m?.questionId||(useActive?activeQuestionId:'');
  const question=state.questions.find(q=>q.id===questionId);
  const item = m || { questionId, attemptId:latestAttempt(questionId)?.id||'', title:question?.title||'', category:question?.category||'', note:'', mastery:'低', status:'new', reviewCount:0, lastReview:'', nextReview:dateLabel(new Date(Date.now()+86400000)) };
  openModal(`<form id="mistakeForm" data-id="${item.id||''}"><input type="hidden" name="questionId" value="${esc(questionId||'')}"><input type="hidden" name="attemptId" value="${esc(item.attemptId||'')}"><div class="modal-head"><div><h2 id="mistakeFormTitle">${item.id?'编辑错题':'记录错题'}</h2><p>记录错误知识点和下一次复习时间。</p></div><button type="button" class="icon-button" data-action="close-modal">${icon('close')}</button></div><div class="modal-body"><div class="form-field"><label>题目</label><input name="title" required value="${esc(item.title)}"></div><div class="form-grid"><div class="form-field"><label>分类</label><input name="category" value="${esc(item.category)}"></div><div class="form-field"><label>掌握度</label><select name="mastery">${['低','中','高'].map(v=>`<option ${item.mastery===v?'selected':''}>${v}</option>`).join('')}</select></div></div><div class="form-field"><label>错误知识点 / 笔记</label><textarea name="note">${esc(item.note)}</textarea></div><div class="form-grid"><div class="form-field"><label>状态</label><select name="status">${[['new','待复习'],['reviewing','复习中'],['mastered','已掌握']].map(([v,l])=>`<option value="${v}" ${item.status===v?'selected':''}>${l}</option>`).join('')}</select></div><div class="form-field"><label>下次复习</label><input type="date" name="nextReview" value="${esc(item.nextReview)}"></div></div></div><div class="modal-foot"><button type="button" class="button button-quiet" data-action="close-modal">取消</button><button class="button button-dark" type="submit">保存错题</button></div></form>`,'mistakeFormTitle');
}
function learningModal() {
  openModal(`<form id="learningForm"><div class="modal-head"><div><h2 id="learningFormTitle">添加学习任务</h2><p>预计投入时间为主观估计。</p></div><button type="button" class="icon-button" data-action="close-modal">${icon('close')}</button></div><div class="modal-body"><div class="form-field"><label>任务</label><input name="title" required></div><div class="form-grid"><div class="form-field"><label>方向</label><select name="direction"><option value="both">通用</option><option value="fullstack">中文全栈</option><option value="ai">AI 应用</option></select></div><div class="form-field"><label>优先级</label><select name="priority"><option>高</option><option>中</option><option>低</option></select></div><div class="form-field"><label>主观预计小时</label><input name="estimate" type="number" min="0" value="2"></div></div><div class="form-field"><label>说明 / 完成标准</label><textarea name="note"></textarea></div></div><div class="modal-foot"><button type="button" class="button button-quiet" data-action="close-modal">取消</button><button class="button button-dark" type="submit">添加</button></div></form>`,'learningFormTitle');
}
function versionCompareModal() {
  const versions = state.resumeVersions.filter(v=>v.direction===state.preferences.direction).slice(-2);
  if(versions.length<2){toast('至少保存两个版本后才能对比。');return;}
  const [a,b]=versions;
  openModal(`<div class="modal-head"><div><h2 id="compareTitle">版本对比</h2><p>${dateLabel(a.createdAt)} → ${dateLabel(b.createdAt)}</p></div><button class="icon-button" data-action="close-modal">${icon('close')}</button></div><div class="modal-body"><div class="compare-grid"><div class="compare-box"><h4>较早版本</h4><pre>${esc(resumeToMarkdown(a.content))}</pre></div><div class="compare-box"><h4>较新版本</h4><pre>${esc(resumeToMarkdown(b.content))}</pre></div></div></div>`,'compareTitle');
}

async function copyText(text) {
  try {
    if(navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
    else {
      const t=document.createElement('textarea');t.value=text;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();
      const copied=document.execCommand('copy');t.remove();if(!copied)throw new Error('copy failed');
    }
    return true;
  } catch { toast('复制失败，请手动选择文本复制。'); return false; }
}
function evidenceMarkdown(e) { return `### ${e.id} ${e.title}\n- 状态：${statusLabels[e.status]}\n- 边界：${e.boundary==='branch_only'?'不能外推到 main 已上线':'已有 main 证据'}\n- 来源：${e.path}\n- 分支：${e.branch}\n- Commit：${e.sha}\n- PR：${e.pr}\n- 验证：${e.verification}\n- 结果：${e.result}\n- 支持：${e.supports}\n- 不能证明：${e.limits}\n- 更新：${e.updatedAt}`; }
function resumeToMarkdown(content) { return resumeSections.map(([k,l])=>`## ${l}\n\n${content[k]||''}`).join('\n\n'); }
function download(filename, content, type='text/plain;charset=utf-8') {
  const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
function exportJSON() { download(`求职研发工作台-${dateLabel(new Date())}.json`,JSON.stringify(state,null,2),'application/json;charset=utf-8');toast('JSON 备份已导出。'); }
function exportMarkdown() {
  const lines=['# 求职研发工作台导出','',`更新时间：${state.meta.updatedAt}`,'','## 岗位','',...state.jobs.map(j=>`- ${j.company} · ${j.role} · ${j.cities.join('/')} · ${salaryText(j)} · ${jobStatus[j.stage]}`),'','## 证据','',...state.evidence.map(evidenceMarkdown),'','## 当前方向简历','',resumeToMarkdown(state.resume[state.preferences.direction])];
  download(`求职研发工作台-${dateLabel(new Date())}.md`,lines.join('\n'),'text/markdown;charset=utf-8');toast('Markdown 已导出。');
}
function exportCSV() {
  const jobRows=[['记录类型','ID','公司 / 标题','岗位 / 模块','城市 / 类型','薪资 / 状态','投递状态 / 分支','来源 / SHA','备注 / 支持结论','不能证明 / 限制','更新日期'],...state.jobs.map(j=>['岗位',j.id,j.company,j.role,(j.cities||[]).join('/'),salaryText(j),jobStatus[j.stage],j.source||'',j.notes||'',j.jdText?'JD 原文见 JSON 备份':'',j.publishedAt||'']),...state.evidence.map(e=>['证据',e.id,e.title,e.module,e.type,statusLabels[e.status],e.branch,e.path,e.supports,e.limits,e.updatedAt])];
  const cell=value=>{const text=String(value??'');return `"${(/^\s*[=+\-@]/.test(text)?`'${text}`:text).replace(/"/g,'""')}"`;};
  const csv='\ufeff'+jobRows.map(r=>r.map(cell).join(',')).join('\n');
  download(`求职研发工作台-岗位与证据-${dateLabel(new Date())}.csv`,csv,'text/csv;charset=utf-8');toast('岗位与证据 CSV 已导出。');
}
async function refreshGitHub() {
  toast('正在通过公开 GitHub API 核实…');
  try {
    const repo=window.REPO_CONST.REPO;
    const [prRes,branchRes,mainRes]=await Promise.all([
      fetch(`https://api.github.com/repos/${repo}/pulls/1`),
      fetch(`https://api.github.com/repos/${repo}/branches/${encodeURIComponent(window.REPO_CONST.BRANCH)}`),
      fetch(`https://api.github.com/repos/${repo}/branches/main`)
    ]);
    if(![prRes,branchRes,mainRes].every(r=>r.ok))throw new Error('GitHub API 请求失败');
    const [pr,branch,main]=await Promise.all([prRes.json(),branchRes.json(),mainRes.json()]);
    const headSha=pr.head?.sha||branch.commit.sha;
    const [checksRes,branchTreeRes,mainTreeRes]=await Promise.all([
      fetch(`https://api.github.com/repos/${repo}/commits/${encodeURIComponent(headSha)}/check-runs`),
      fetch(`https://api.github.com/repos/${repo}/git/trees/${encodeURIComponent(branch.commit.sha)}?recursive=1`),
      fetch(`https://api.github.com/repos/${repo}/git/trees/${encodeURIComponent(main.commit.sha)}?recursive=1`)
    ]);
    if(![checksRes,branchTreeRes,mainTreeRes].every(r=>r.ok))throw new Error('GitHub 树或 Checks 请求失败');
    const [checks,branchTree,mainTree]=await Promise.all([checksRes.json(),branchTreeRes.json(),mainTreeRes.json()]);
    if(branchTree.truncated || mainTree.truncated)throw new Error('GitHub 树结果不完整');
    const corePaths=['erp/registry.py','erp/models.py','erp/services/workflows.py','erp/tests/test_workflows.py','docs/VALIDATION.md'];
    const paths=tree=>new Set((tree.tree||[]).map(item=>item.path));
    const branchPaths=paths(branchTree),mainPaths=paths(mainTree);
    const branchImplemented=corePaths.every(path=>branchPaths.has(path));
    const mainContains=corePaths.every(path=>mainPaths.has(path));
    const runs=checks.check_runs||[];
    state.repo.pr={...state.repo.pr,state:pr.state,merged:!!pr.merged,mergedAt:pr.merged_at,mergeable:pr.mergeable,title:pr.title,changedFiles:pr.changed_files,additions:pr.additions,deletions:pr.deletions,updatedAt:pr.updated_at,headSha};
    state.repo.branch.sha=branch.commit.sha;state.repo.main.sha=main.commit.sha;
    state.repo.stages={...state.repo.stages,branchImplemented,prSubmitted:true,prMerged:!!pr.merged,mainContains};
    state.repo.main.note=`已检查 ${corePaths.length} 个核心实现路径；main ${mainContains?'全部存在':'未包含全部核心实现'}。路径存在不等于功能已验收。`;
    state.project.mainStatus=mainContains?'main 已包含核心实现路径；部署与使用仍需独立验证':'main 未包含全部核心实现路径；完整实现仍在开发分支';
    state.repo.checks=`PR head ${headSha.slice(0,8)} · ${runs.length?`${runs.length} 个 check runs：${runs.every(r=>r.conclusion==='success')?'全部 success':'存在非成功状态'}`:'无 check runs'}`;
    state.repo.lastVerified=nowISO();state.repo.live=true;state.meta.repoVerifiedAt=nowISO();
    if(saveState(true)){render();toast('GitHub 状态已更新；简历文案未被自动覆盖。');}else render();
  } catch { toast('实时核实失败，保留上次结果。可稍后重试或手动更新。'); }
}

function submitAttempt() {
  const q=state.questions.find(q=>q.id===activeQuestionId);const text=$('#interviewAnswer')?.value.trim()||'';
  if(text.length<30){toast('请先写下至少 30 字的回答要点。');return;}
  const numbers=(text.match(/\d+/g)||[]).length;
  const structure=Math.min(100,35+['背景','目标','负责','行动','结果','首先','然后','最终'].filter(w=>text.includes(w)).length*10+Math.min(15,Math.floor(text.length/40)));
  const specificity=Math.min(100,35+numbers*15+Math.min(25,Math.floor(text.length/20)));
  const evidence=Math.min(100,30+(text.match(/证据|E\d{3}|分支|main|未合并|不能证明/g)||[]).length*18+Math.min(16,Math.floor(text.length/50)));
  const score=Math.round(structure*.35+specificity*.3+evidence*.35);
  const tips=[];
  if(text.length<120)tips.push('回答偏短，补充背景、个人行动和结果。');else tips.push('篇幅足够，注意压缩铺垫，突出个人贡献。');
  if(!numbers)tips.push('加入可验证的数字或明确证据引用。');else tips.push('数字已出现，请说明统计口径和验证环境。');
  if(!/证据|E\d{3}|分支|main|未合并|不能证明/.test(text))tips.push('补充证据边界：开发分支不等于 main 已上线。');else tips.push('具备证据意识，继续区分代码事实与个人判断。');
  const attempt={id:uid('A'),questionId:q.id,answer:text,score,structure,specificity,evidence,tips,createdAt:nowISO()};
  state.attempts.push(attempt);saveAndNotify(`作答已保存，规则反馈 ${score} 分。`);
}
function toggleTimer() {
  timerRunning=!timerRunning;
  if(timerRunning)timerInterval=setInterval(()=>{timerSeconds++;if($('#timerValue'))$('#timerValue').textContent=formatTime(timerSeconds);},1000);else clearInterval(timerInterval);
  render();
}
function resetTimer(){clearInterval(timerInterval);timerRunning=false;timerSeconds=0;render();}

function globalSearch(query) {
  const box=$('#searchResults');const q=query.trim().toLowerCase();
  if(!q){box.hidden=true;box.innerHTML='';return;}
  const results=[];
  state.jobs.forEach(j=>{if(`${j.company}${j.role}`.toLowerCase().includes(q))results.push({type:'job',id:j.id,title:j.role,sub:j.company,icon:'briefcase'});});
  state.evidence.forEach(e=>{if(`${e.title}${e.path}${e.supports}`.toLowerCase().includes(q))results.push({type:'evidence',id:e.id,title:e.title,sub:`${e.id} · ${e.path}`,icon:'folder'});});
  state.technologies.forEach(t=>{if(t.name.toLowerCase().includes(q))results.push({type:'tech',id:t.id,title:t.name,sub:t.category,icon:'layers'});});
  state.questions.forEach(item=>{if(`${item.title}${item.tags.join('')}`.toLowerCase().includes(q))results.push({type:'question',id:item.id,title:item.title,sub:item.category,icon:'mic'});});
  box.innerHTML=results.length?results.slice(0,8).map(r=>`<button class="search-result" data-action="search-result" data-type="${r.type}" data-id="${r.id}"><span class="result-icon">${icon(r.icon)}</span><span><strong>${esc(r.title)}</strong><small>${esc(r.sub)}</small></span></button>`).join(''):'<div class="search-empty">没有匹配结果</div>';
  box.hidden=false;
}

document.addEventListener('click', event => {
  const target=event.target.closest('[data-action]');
  if(!target)return;
  const a=target.dataset.action;
  if(a==='close-modal'){if(event.target===target||event.target.closest('button[data-action="close-modal"]')===target)closeModal();return;}
  if(a==='close-drawer'){if(event.target===target||event.target.closest('button[data-action="close-drawer"]')===target)closeDrawer();return;}
  if(a==='go')navigate(target.dataset.view);
  if(a==='set-direction')setDirection(target.dataset.direction);
  if(a==='add-job')jobModal();
  if(a==='edit-job')jobModal(state.jobs.find(j=>j.id===target.dataset.id));
  if(a==='delete-job'){if(confirm('确定删除这个岗位吗？')){state.jobs=state.jobs.filter(j=>j.id!==target.dataset.id);saveState();render();toast('岗位已删除。');}}
  if(a==='analyze-job'){const j=state.jobs.find(j=>j.id===target.dataset.id);activeJDId=null;jdDraft={id:null,jobId:j.id,title:j.role,company:j.company,text:j.jdText||'',requirements:[],competitiveness:j.match};navigate('jd');setTimeout(extractJD,0);}
  if(a==='new-jd'){activeJDId=null;jdDraft=emptyJD();compareJDIds=[];render();}
  if(a==='save-jd')saveJD();
  if(a==='extract-jd')extractJD();
  if(a==='select-jd'){const jd=state.jds.find(j=>j.id===target.dataset.id);activeJDId=jd.id;if(!jd.jobId){const job=state.jobs.find(j=>j.company===jd.company&&j.role===jd.title);if(job)jd.jobId=job.id;}render();}
  if(a==='open-project-edit')projectModal();
  if(a==='add-difficulty')difficultyModal();
  if(a==='edit-difficulty')difficultyModal(state.project.difficulties.find(d=>d.id===target.dataset.id));
  if(a==='add-achievement')achievementModal();
  if(a==='add-evidence')evidenceModal();
  if(a==='edit-evidence'){closeDrawer();evidenceModal(state.evidence.find(e=>e.id===target.dataset.id));}
  if(a==='open-evidence')evidenceDrawer(target.dataset.id);
  if(a==='copy-evidence'){const e=state.evidence.find(e=>e.id===target.dataset.id);copyText(evidenceMarkdown(e)).then(ok=>{if(ok)toast('证据引用已复制。');});}
  if(a==='archive-evidence'){const e=state.evidence.find(e=>e.id===target.dataset.id);e.archived=!e.archived;syncEvidenceLinks();saveState();render();toast(e.archived?'证据已归档，关联能力状态已重算。':'证据已恢复，关联能力状态已重算。');}
  if(a==='delete-evidence'){const id=target.dataset.id;const refs=[...state.project.difficulties.filter(d=>d.evidenceId===id).map(d=>`难点 ${d.title}`),...state.project.achievements.filter(x=>x.source===id).map(x=>`成果 ${x.name}`),...state.questions.filter(q=>(q.evidenceIds||[]).includes(id)).map(q=>`面试题 ${q.id}`)];const resumeRefs=[...Object.entries(state.resume).filter(([,content])=>Object.values(content).some(text=>String(text).includes(`[证据 ${id}]`))).map(([direction])=>`${direction==='ai'?'AI 应用':'中文全栈'}简历`),...state.resumeVersions.filter(v=>Object.values(v.content||{}).some(text=>String(text).includes(`[证据 ${id}]`))).map(v=>`简历版本 ${v.label}`)];if(refs.length||resumeRefs.length){toast(`无法删除：仍被${[...refs,...resumeRefs].join('、')}引用。可先归档或解除引用。`);return;}if(confirm('确定删除这张证据卡吗？关联技术状态会重新计算。')){state.evidence=state.evidence.filter(e=>e.id!==id);syncEvidenceLinks();closeDrawer();saveState();render();toast('证据已删除，关联能力状态已重算。');}}
  if(a==='edit-github')githubModal();
  if(a==='refresh-github')refreshGitHub();
  if(a==='add-tech')techModal();
  if(a==='resume-section'){activeResumeSection=target.dataset.section;render();}
  if(a==='toggle-lock'){const d=state.preferences.direction;state.resumeLocks[d]||={};state.resumeLocks[d][activeResumeSection]=!state.resumeLocks[d][activeResumeSection];saveState();render();toast(state.resumeLocks[d][activeResumeSection]?'段落已锁定。':'段落已解锁。');}
  if(a==='insert-evidence'){const id=$('#evidenceInsertSelect').value;if(!id){toast('请先选择一条证据。');return;}const editor=$('#resumeEditor');if(editor?.disabled)return;editor.value+=` [证据 ${id}]`;editor.dispatchEvent(new Event('input',{bubbles:true}));}
  if(a==='copy-resume-section')copyText(state.resume[state.preferences.direction][activeResumeSection]||'').then(ok=>{if(ok)toast('当前段落已复制。');});
  if(a==='save-resume-version'){state.resumeVersions.push({id:uid('V'),direction:state.preferences.direction,label:`${state.preferences.direction==='ai'?'AI 应用':'中文全栈'}版本 ${state.resumeVersions.filter(v=>v.direction===state.preferences.direction).length+1}`,content:clone(state.resume[state.preferences.direction]),createdAt:nowISO()});saveAndNotify('新版本已保存。');}
  if(a==='restore-version'){const v=state.resumeVersions.find(v=>v.id===target.dataset.id);if(confirm('恢复该版本？当前内容会先自动保存为一个新版本，锁定段落保持不变。')){state.resumeVersions.push({id:uid('V'),direction:v.direction,label:'恢复前自动备份',content:clone(state.resume[v.direction]),createdAt:nowISO()});const restored=clone(v.content);Object.keys(restored).forEach(key=>{if(state.resumeLocks[v.direction]?.[key])restored[key]=state.resume[v.direction][key];});state.resume[v.direction]=restored;saveState();render();toast('版本已恢复；锁定段落保持不变。');}}
  if(a==='compare-versions')versionCompareModal();
  if(a==='export-resume'){download(`${state.preferences.direction==='ai'?'AI应用':'中文全栈'}-求职话术.md`,resumeToMarkdown(state.resume[state.preferences.direction]),'text/markdown;charset=utf-8');toast('Markdown 已导出。');}
  if(a==='select-question'){activeQuestionId=target.dataset.id;showReference=false;resetTimer();}
  if(a==='toggle-timer')toggleTimer();
  if(a==='reset-timer')resetTimer();
  if(a==='toggle-reference'){showReference=!showReference;render();}
  if(a==='submit-attempt')submitAttempt();
  if(a==='add-mistake'){const qid=target.dataset.id;mistakeModal(qid?state.mistakes.find(m=>m.questionId===qid):undefined,!!qid);}
  if(a==='edit-mistake')mistakeModal(state.mistakes.find(m=>m.id===target.dataset.id));
  if(a==='delete-mistake'){if(confirm('确定删除这道错题吗？')){state.mistakes=state.mistakes.filter(m=>m.id!==target.dataset.id);saveState();render();toast('错题已删除。');}}
  if(a==='review-mistake'){const m=state.mistakes.find(m=>m.id===target.dataset.id);m.reviewCount=(m.reviewCount||0)+1;m.lastReview=dateLabel(new Date());m.nextReview=dateLabel(new Date(Date.now()+(m.mastery==='高'?7:3)*86400000));m.status=m.mastery==='高'?'mastered':'reviewing';saveState();render();toast('已记录一次复习。');}
  if(a==='mistake-to-learning'){const m=state.mistakes.find(m=>m.id===target.dataset.id);if(state.learningTasks.some(t=>t.sourceMistakeId===m.id)){toast('这道错题已有成长任务，可在成长规划中查看。');return;}state.learningTasks.push({id:uid('L'),title:`复盘并补练：${m.title}`,direction:'both',priority:m.mastery==='低'?'高':'中',estimate:1,note:m.note||'完成标准：能脱离笔记重新作答，并记录验证证据。',status:'todo',sourceMistakeId:m.id});saveAndNotify('已转为成长任务，请到成长规划设置投入时间。');}
  if(a==='add-learning')learningModal();
  if(a==='delete-learning'){state.learningTasks=state.learningTasks.filter(t=>t.id!==target.dataset.id);saveState();render();}
  if(a==='save-plan'){state.plans||=[];state.plans.push({id:uid('P'),direction:state.preferences.direction,label:`${state.preferences.direction==='ai'?'AI 应用':'中文全栈'}方案 ${state.plans.filter(p=>p.direction===state.preferences.direction).length+1}`,taskIds:state.learningTasks.filter(t=>t.direction==='both'||t.direction===state.preferences.direction).map(t=>t.id),createdAt:nowISO()});saveAndNotify('当前方案已保存。');}
  if(a==='restore-plan'){const p=state.plans.find(p=>p.id===target.dataset.id);state.learningTasks.forEach(t=>{if(p.taskIds.includes(t.id))t.status='todo';});saveState();render();toast('方案任务已恢复为待办。');}
  if(a==='export-json')exportJSON();
  if(a==='export-markdown')exportMarkdown();
  if(a==='export-csv')exportCSV();
  if(a==='choose-import')$('#importFile').click();
  if(a==='import-json')importJSON($('#importText').value);
  if(a==='reset-data'){if(confirm('将清除本机全部编辑数据。建议先导出 JSON。确定继续吗？')){try{localStorage.removeItem(STORAGE_KEY);}catch{toast('无法清除浏览器存储，当前数据未改变。');return;}state=clone(window.ERP_SEED);storageRecoveryBlocked=false;storageRecoveryWarning='';stateDirty=true;activeJDId=null;jdDraft=emptyJD();compareJDIds=[];if(saveState(true)){render();toast('本地数据已重置。');}else render();}}
  if(a==='search-result'){const type=target.dataset.type,id=target.dataset.id;$('#searchResults').hidden=true;$('#globalSearch').value='';if(type==='job'){navigate('jobs');setTimeout(()=>jobModal(state.jobs.find(j=>j.id===id)),0);}if(type==='evidence'){navigate('evidence');setTimeout(()=>evidenceDrawer(id),0);}if(type==='tech'){navigate('skills');filters.skills.q=state.technologies.find(t=>t.id===id)?.name||'';render();}if(type==='question'){navigate('interview');activeQuestionId=id;render();}}
});

document.addEventListener('input', event => {
  const el=event.target;
  if(el.id==='globalSearch')globalSearch(el.value);
  if(el.id==='jobSearch'){filters.jobs.q=el.value;const pos=el.selectionStart;render();const n=$('#jobSearch');n?.focus();n?.setSelectionRange(pos,pos);}
  if(el.id==='evidenceSearch'){filters.evidence.q=el.value;const pos=el.selectionStart;render();const n=$('#evidenceSearch');n?.focus();n?.setSelectionRange(pos,pos);}
  if(el.id==='skillSearch'){filters.skills.q=el.value;const pos=el.selectionStart;render();const n=$('#skillSearch');n?.focus();n?.setSelectionRange(pos,pos);}
  if(el.id==='questionSearch'){filters.questions.q=el.value;const pos=el.selectionStart;render();const n=$('#questionSearch');n?.focus();n?.setSelectionRange(pos,pos);}
  if(el.id==='mistakeSearch'){filters.mistakes.q=el.value;const pos=el.selectionStart;render();const n=$('#mistakeSearch');n?.focus();n?.setSelectionRange(pos,pos);}
  if(el.id==='resumeEditor'){state.resume[state.preferences.direction][el.dataset.field]=el.value;$('#riskPanel').innerHTML=riskHTML(factCheck(el.value));saveState();}
  if(el.id==='interviewAnswer'){state.interviewDrafts||={};state.interviewDrafts[el.dataset.question]=el.value;$('#answerCount').textContent=`${el.value.length} 字`;saveState();}
  if(el.id==='jdTitle'||el.id==='jdCompany'||el.id==='jdText'||el.id==='jdCompetitiveness'||el.id==='jdResponsibilities'||el.id==='jdEducation'||el.id==='jdInternshipDuration'){const d=currentJDDraft();if(activeJDId){const jd=state.jds.find(j=>j.id===activeJDId);Object.assign(jd,d);}else jdDraft=d;saveState();}
  if(el.matches('[data-req-field]')){const d=currentJDDraft();const r=d.requirements[Number(el.dataset.reqIndex)];if(r){r[el.dataset.reqField]=el.value;if(el.dataset.reqField==='name')r.techId=state.technologies.find(t=>t.name.toLowerCase()===el.value.toLowerCase())?.id||'';}if(activeJDId){const jd=state.jds.find(j=>j.id===activeJDId);Object.assign(jd,d);}else jdDraft=d;saveState();}
});

document.addEventListener('change', event => {
  const el=event.target;
  if(el.id==='jobType'){
    const formal=el.value==='formal';const unit=$('#jobSalaryUnit');const hint=$('#salaryUnitHint');
    if(unit){unit.querySelector('option[value="day"]').disabled=formal;if(formal&&unit.value==='day')unit.value='month';}
    if(hint)hint.textContent=formal?'正式岗位仅支持月薪；已有异常记录请手动调整，不会自动改写。':'实习可选择日薪或月薪。';
  }
  if(el.matches('[data-filter]')){
    const f=el.dataset.filter;
    if(f==='job-city'){filters.jobs.cities=$$('[data-filter="job-city"]:checked').map(x=>x.value);render();return;}
    const map={'job-direction':['jobs','direction'],'job-size':['jobs','size'],'job-status':['jobs','status'],'job-unit':['jobs','unit'],'job-min':['jobs','min'],'evidence-status':['evidence','status'],'evidence-module':['evidence','module'],'evidence-tech':['evidence','tech'],'evidence-direction':['evidence','direction'],'evidence-sort':['evidence','sort'],'skill-category':['skills','category'],'skill-erp':['skills','erp'],'question-category':['questions','category'],'mistake-status':['mistakes','status'],'mistake-mastery':['mistakes','mastery']};
    if(map[f]){filters[map[f][0]][map[f][1]]=el.value;render();}
  }
  if(el.dataset.action==='toggle-task'){const t=state.tasks.find(t=>t.id===el.dataset.id);t.done=el.checked;saveState();render();}
  if(el.dataset.action==='toggle-learning'){const t=state.learningTasks.find(t=>t.id===el.dataset.id);t.status=el.checked?'done':'todo';saveState();render();}
  if(el.dataset.action==='update-tech'){const t=state.technologies.find(t=>t.id===el.dataset.id);t[el.dataset.field]=el.value;saveState();toast('技术状态已更新。');}
  if(el.dataset.action==='update-mistake'){const m=state.mistakes.find(m=>m.id===el.dataset.id);m[el.dataset.field]=el.value;if(m.mastery==='高')m.status='mastered';else if(m.status==='mastered')m.status='reviewing';saveState();render();}
  if(el.dataset.action==='compare-jd'){const id=el.dataset.id;if(el.checked){if(compareJDIds.length>=3){el.checked=false;toast('最多同时对比 3 份 JD。');}else compareJDIds.push(id);}else compareJDIds=compareJDIds.filter(x=>x!==id);render();}
  if(el.id==='importFile')el.files[0]?.text().then(text=>{$('#importText').value=text;toast('文件已读取，请验证并导入。');}).catch(()=>toast('文件读取失败，请重新选择 JSON 文件。'));
});

document.addEventListener('submit', event => {
  const form=event.target;
  if(!['jobForm','evidenceForm','projectForm','difficultyForm','achievementForm','githubForm','mistakeForm','learningForm','techForm'].includes(form.id))return;
  event.preventDefault();const data=Object.fromEntries(new FormData(form));const id=form.dataset.id;
  if(form.id==='jobForm'){
    if(data.type==='formal'&&data.salaryUnit!=='month'){toast('正式岗位只能保存月薪，请手动选择月薪；系统不会自动转换原有金额。');return;}
    data.cities=$$('input[name="cities"]:checked',form).map(x=>x.value);data.salaryAmount=data.salaryAmount===''?null:Number(data.salaryAmount);data.match=data.match===''?null:Number(data.match);
    if(id)state.jobs=state.jobs.map(j=>j.id===id?{...j,...data}:j);else state.jobs.unshift({id:uid('J'),...data});
    closeModal();saveAndNotify('岗位已保存。');
  }
  if(form.id==='evidenceForm'){
    data.techIds=String(data.techIds||'').split(/[,，]/).map(s=>s.trim()).filter(Boolean);
    const unknownTechs=data.techIds.filter(id=>!state.technologies.some(t=>t.id===id));
    if(unknownTechs.length){toast(`未找到技术 ID：${unknownTechs.join('、')}。请先在技术能力中添加。`);return;}
    if(id)state.evidence=state.evidence.map(e=>e.id===id?{...e,...data}:e);else state.evidence.unshift({id:uid('E'),...data});
    syncEvidenceLinks();closeModal();if(saveState(true)){render();toast('证据卡已保存，关联技术状态已重算。');}else render();
  }
  if(form.id==='projectForm'){Object.assign(state.project,data);closeModal();saveAndNotify('项目介绍已更新。');}
  if(form.id==='difficultyForm'){state.project.difficulties||=[];data.techs=String(data.techs||'').split(/[、，]/).filter(Boolean);if(id)state.project.difficulties=state.project.difficulties.map(d=>d.id===id?{...d,...data}:d);else state.project.difficulties.unshift({id:uid('D'),...data});closeModal();saveAndNotify('难点卡片已保存。');}
  if(form.id==='achievementForm'){state.project.achievements||=[];state.project.achievements.unshift({id:uid('M'),...data});closeModal();saveAndNotify('成果指标已保存。');}
  if(form.id==='githubForm'){
    state.repo.pr.state=data.state;state.repo.pr.merged=data.merged==='true';state.repo.pr.headSha=data.branchSha;state.repo.main.sha=data.mainSha;state.repo.branch.sha=data.branchSha;state.repo.checks=data.checks;state.repo.stages=Object.fromEntries(['branchImplemented','prSubmitted','prMerged','mainContains','deployed','inUse'].map(k=>[k,k==='prMerged'?state.repo.pr.merged:$$('input[name="stages"]:checked',form).some(x=>x.value===k)]));state.repo.lastVerified=nowISO();state.repo.live=false;state.project.mainStatus=state.repo.stages.mainContains?'手动核实：main 已包含核心实现；部署与使用仍需独立验证':'手动核实：main 未包含完整核心实现；完整实现仍在开发分支';closeModal();saveAndNotify('手动核实结果已保存。');
  }
  if(form.id==='mistakeForm'){if(id)state.mistakes=state.mistakes.map(m=>m.id===id?{...m,...data}:m);else state.mistakes.unshift({id:uid('X'),...data,reviewCount:0,lastReview:''});closeModal();saveAndNotify('错题已保存。');}
  if(form.id==='learningForm'){data.estimate=Number(data.estimate);state.learningTasks.push({id:uid('L'),...data,status:'todo'});closeModal();saveAndNotify('学习任务已添加。');}
  if(form.id==='techForm'){state.technologies.push({id:uid('tech'),...data,evidenceIds:[]});closeModal();saveAndNotify('技术项已添加。');}
});

function saveJD() {
  const draft=currentJDDraft();
  if(!draft.text.trim()){toast('请先粘贴 JD 原文。');return;}
  draft.title=draft.title||'未命名岗位';draft.company=draft.company||'公司待补充';
  if(activeJDId){const jd=state.jds.find(j=>j.id===activeJDId);Object.assign(jd,draft);}else{draft.id=uid('JD');state.jds.push(draft);activeJDId=draft.id;}
  let existing=state.jobs.find(j=>j.id===draft.jobId)||state.jobs.find(j=>j.company===draft.company&&j.role===draft.title);
  if(existing)Object.assign(existing,{company:draft.company,role:draft.title,jdText:draft.text,jdId:draft.id});
  else{existing={id:uid('J'),company:draft.company,role:draft.title,size:'中小',cities:[],direction:state.preferences.direction,type:'internship',salaryAmount:null,salaryUnit:'month',salarySource:'estimate',jdText:draft.text,techStack:(draft.requirements||[]).map(r=>r.name).join('、'),stage:'saved',difficulty:'中',match:draft.competitiveness,next:'完善岗位信息并评估',notes:'由 JD 对比中心创建',jdId:draft.id};state.jobs.push(existing);}
  draft.jobId=existing.id;
  syncEvidenceLinks();
  saveAndNotify('JD 已保存，并同步创建/更新岗位库记录。');
}
function techModal(){openModal(`<form id="techForm"><div class="modal-head"><div><h2 id="techFormTitle">添加技术</h2><p>ERP 证据与个人掌握状态分开维护。</p></div><button type="button" class="icon-button" data-action="close-modal">${icon('close')}</button></div><div class="modal-body"><div class="form-field"><label>技术名称</label><input name="name" required></div><div class="form-field"><label>分类</label><input name="category" required></div><div class="form-grid"><div class="form-field"><label>ERP 证据状态</label><select name="erpStatus" disabled><option value="none">无 ERP 证据</option></select><small class="tiny muted">创建证据卡并关联技术后自动更新</small></div><div class="form-field"><label>个人掌握状态</label><select name="personalStatus">${Object.keys(personalLabels).map(v=>`<option>${v}</option>`).join('')}</select></div></div><div class="form-field"><label>备注</label><textarea name="notes"></textarea></div></div><div class="modal-foot"><button type="button" class="button button-quiet" data-action="close-modal">取消</button><button class="button button-dark" type="submit">添加</button></div></form>`,'techFormTitle');}
function importJSON(text){
  let parsed;
  try { parsed=JSON.parse(text); } catch { toast('JSON 格式无效，未修改当前数据。'); return; }
  if(!validateStateShape(parsed)){toast('JSON 结构不兼容，未修改当前数据。');return;}
  if(!confirm('导入将替换当前本机数据。系统会先自动备份当前数据，确定继续吗？'))return;
  if(!storageRecoveryBlocked && !commitState(false)){toast('当前修改无法保存，已取消导入。请先导出备份。');return;}
  const previous=state;
  const wasBlocked=storageRecoveryBlocked;
  const previousWarning=storageRecoveryWarning;
  const backupKey=`${STORAGE_KEY}-before-import-${Date.now()}`;
  try{
    const currentRaw=localStorage.getItem(STORAGE_KEY)||JSON.stringify(previous);
    localStorage.setItem(backupKey,currentRaw);
  }catch{toast('自动备份失败，已取消导入，当前数据未改变。');return;}
  const imported=normalizeState(parsed);
  syncEvidenceLinks();
  state=imported;stateDirty=true;storageRecoveryBlocked=false;storageRecoveryWarning='';activeJDId=null;jdDraft=emptyJD();compareJDIds=[];
  activeQuestionId=state.questions[0]?.id||null;
  if(!commitState()){
    state=previous;stateDirty=false;storageRecoveryBlocked=wasBlocked;storageRecoveryWarning=previousWarning;applyTheme();render();toast('导入数据写入失败，已恢复当前数据。请检查浏览器存储空间。');return;
  }
  applyTheme();render();toast(`数据导入成功；导入前数据已备份到 ${backupKey}。`);
}

document.addEventListener('keydown', event => {
  if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();$('#globalSearch').focus();}
  if(event.key==='Escape'){if($('#modalRoot').children.length)closeModal();else if($('#drawerRoot').children.length)closeDrawer();else{$('#searchResults').hidden=true;}}
  if(event.key==='Tab'){const container=$('.modal')||$('.drawer');if(!container)return;const items=$$('button:not(:disabled),input,textarea,select,a[href]',container).filter(x=>x.offsetParent!==null);if(!items.length)return;const first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
});

$$('.nav-item').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.view)));
$('#themeToggle').addEventListener('click',()=>{state.preferences.theme=state.preferences.theme==='dark'?'light':'dark';applyTheme();saveState();});
$('#manualSave').addEventListener('click',()=>{if(saveState(true))toast('已保存到本机浏览器（仅本机、未云端同步）。');});
document.addEventListener('click',e=>{if(!e.target.closest('.global-search'))$('#searchResults').hidden=true;});
window.addEventListener('hashchange',()=>navigate(location.hash.slice(1)));
window.addEventListener('pagehide',()=>commitState(false));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')commitState(false);});

state.project.difficulties ||= [
  {id:'D001',title:'订单状态与变更审批的一致性',problem:'订单生命周期涉及多个业务动作，非法转换或单人自批会破坏可追溯性。',solution:'在 Service 层集中校验状态与版本，变更申请与最后编辑人不得自批，并配合事务回滚。',techs:['Django','事务','状态机'],contribution:'待补充：写清个人设计、编码与测试范围',evidenceId:'E004'},
  {id:'D002',title:'库存竞争与超卖风险',problem:'两个工单可能同时争用同一物料，需要避免重复扣减。',solution:'使用条件更新、CAS 版本与 PostgreSQL 行锁，并通过双工单竞争测试验证。',techs:['PostgreSQL','事务','并发'],contribution:'待补充：写清个人负责的并发场景',evidenceId:'E005'},
  {id:'D003',title:'审计历史缺失与事实表达',problem:'历史记录可能缺少前值，不能把缺失当作清空，也不能补造变化。',solution:'保留原始 JSON，区分缺失、null、未记录，并用中文阶段快照展示可比较与不可比部分。',techs:['审计','数据证据','Django'],contribution:'待补充：写清个人实现的展示规则',evidenceId:'E008'}
];
state.project.achievements ||= [
  {id:'M001',name:'测试与迁移验证记录',before:'未验证',after:'文档记载 295 个测试方法',method:'docs/VALIDATION.md；CI Checks API',environment:'GitHub Actions / 文档记录',credibility:'文档证据',source:'E009'},
  {id:'M002',name:'浏览器响应式验证',before:'未验证',after:'文档记载 390×844 无整页横向溢出',method:'仓库验证文档与截图记录',environment:'Chrome 桌面 / 手机视口',credibility:'文档证据',source:'E009'},
  {id:'M003',name:'生产性能 / 用户规模',before:'未验证',after:'未验证',method:'无真实测量数据',environment:'无生产环境证据',credibility:'未验证',source:''}
];
state.interviewDrafts ||= {};
state.plans ||= [];
$$('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
syncEvidenceLinks();
applyTheme();render();
if (storageRecoveryBlocked) setSaveStatus('原数据已隔离', true);
else saveState(true);
