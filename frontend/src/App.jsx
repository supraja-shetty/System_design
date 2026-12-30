import { useEffect, useRef, useState } from 'react';
import EmployeeLogins from './EmployeeLogins';
import { api, getToken, setToken } from './services/api';

const EMPTY_PROJECT = { name: '', description: '' };
const EMPTY_EMPLOYEE = {
  name: '',
  email: '',
  password: ''
};
const EMPTY_TASK = {
  title: '', description: '', project_id: '', employee_id: '',
  status: 'Todo', priority: 'Medium'
};
const EMPTY_ISSUE = {
  title: '',
  description: '',
  project_id: '',
  task_id: '',
  assigned_employee_id: '',
  priority: 'Medium'
};
function DashboardApp({ onLogout, user }) {
  const [page, setPage] = useState(() => {
  const currentPage = window.location.pathname;

  if (currentPage === '/projects') return 'Projects';
  if (currentPage === '/employees') return 'Employees';
  if (currentPage === '/tasks') return 'Tasks';
  if (currentPage === '/issues') return 'Issues';

  return 'Dashboard';
});
  const [dashboard, setDashboard] = useState({});
  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [issues, setIssues] = useState([]);
const [issueForm, setIssueForm] = useState(EMPTY_ISSUE);
  const [allTasks, setAllTasks] = useState([]);
  const [projectForm, setProjectForm] = useState(EMPTY_PROJECT);
  const [employeeForm, setEmployeeForm] = useState(EMPTY_EMPLOYEE);
  const [taskForm, setTaskForm] = useState(EMPTY_TASK);
  const [filters, setFilters] = useState({
    search: '', status: '', employee_id: '', project_id: '',
    sort_by: 'created_at', order: 'desc'
  });
  function navigateToPage(pageName) {
    const pages = {
  Dashboard: '/dashboard',
  Projects: '/projects',
  Employees: '/employees',
  Tasks: '/tasks',
  Issues: '/issues'
};

    window.location.href = pages[pageName];
  }
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [activeSlice, setActiveSlice] = useState(null);
  const [profileId, setProfileId] = useState(null);
  const [teamSearch, setTeamSearch] = useState('');
  const [projectSearch, setProjectSearch] = useState('');
  const [taskView, setTaskView] = useState('Board');
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('theme') || 'light'; } catch { return 'light'; }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('theme', theme); } catch { /* storage is blocked */ }
  }, [theme]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 8000);
    return () => clearTimeout(timer);
  }, [error]);

  async function loadBase() {
    try {
      const [d, p, e, allTaskRecords] = await Promise.all([
        api.dashboard(), api.projects(), api.employees(), api.tasks({})
      ]);
      setDashboard(d);
      setProjects(p);
      setEmployees(e);
      setAllTasks(allTaskRecords);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadTasks() {
    try {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value !== '')
      );
      setTasks(await api.tasks(params));
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadIssues() {
  try {
    setIssues(await api.issues());
  } catch (err) {
    setError(err.message);
  }
}

  useEffect(() => { loadBase(); }, []);
  useEffect(() => { loadIssues(); }, []);
  useEffect(() => { loadTasks(); }, [
    filters.search, filters.status, filters.employee_id,
    filters.project_id, filters.sort_by, filters.order
  ]);

  async function run(action, successMessage) {
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(successMessage);
      await loadBase();
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitProject(e) {
    e.preventDefault();
    await run(() => api.createProject(projectForm), 'Project created successfully');
    setProjectForm(EMPTY_PROJECT);
  }

  async function submitEmployee(e) {
    e.preventDefault();
    await run(
      () => api.createEmployee({
        ...employeeForm,
        email: employeeForm.email.trim() || null
      }),
      'Employee added successfully'
    );
    setEmployeeForm(EMPTY_EMPLOYEE);
  }

  async function submitTask(e) {
    e.preventDefault();
    const payload = {
  ...issueForm,
  project_id: Number(issueForm.project_id),
  task_id: issueForm.task_id
    ? Number(issueForm.task_id)
    : null,
  assigned_employee_id: issueForm.assigned_employee_id
    ? Number(issueForm.assigned_employee_id)
    : null
};
    await run(() => api.createTask(payload), 'Task created successfully');
    setTaskForm(EMPTY_TASK);
  }

  async function submitIssue(e) {
  e.preventDefault();

  const payload = {
    ...issueForm,
    project_id: Number(issueForm.project_id),
    assigned_employee_id: issueForm.assigned_employee_id
      ? Number(issueForm.assigned_employee_id)
      : null
  };

  try {
    setError('');
    setNotice('');

    await api.createIssue(payload);
    setNotice('Issue created successfully');
    setIssueForm(EMPTY_ISSUE);
    await loadIssues();
  } catch (err) {
    setError(err.message);
  }
}

  async function updateTask(id, data) {
    await run(() => api.updateTask(id, data), 'Task updated successfully');
  }

  async function updateIssue(id, data) {
  try {
    setError('');
    setNotice('');

    await api.updateIssue(id, data);
    setNotice('Issue updated successfully');
    await loadIssues();
  } catch (err) {
    setError(err.message);
  }
}

  async function removeTask(id) {
    if (window.confirm('Delete this task?')) {
      await run(() => api.deleteTask(id), 'Task deleted');
    }
  }

  async function removeIssue(id) {
  if (window.confirm('Delete this issue?')) {
    try {
      setError('');
      setNotice('');

      await api.deleteIssue(id);
      setNotice('Issue deleted successfully');
      await loadIssues();
    } catch (err) {
      setError(err.message);
    }
  }
}

  async function removeProject(id) {
    if (window.confirm('Delete this project and all its tasks?')) {
      await run(() => api.deleteProject(id), 'Project deleted');
    }
  }

  async function editProject(project) {
    const name = window.prompt('Enter project name:', project.name);
    if (name?.trim()) {
      await run(
        () => api.updateProject(project.id, { name: name.trim() }),
        'Project updated'
      );
    }
  }

  function showTasks(status = '') {
    setFilters(current => ({
      ...current,
      status,
      search: '',
      employee_id: '',
      project_id: '',
      sort_by: 'created_at',
      order: 'desc'
    }));
    setPage('Tasks');
  }

  function showProjectTasks(projectId) {
    setFilters(current => ({
      ...current,
      status: '',
      search: '',
      employee_id: '',
      project_id: String(projectId),
      sort_by: 'created_at',
      order: 'desc'
    }));
    setPage('Tasks');
  }

  const totalTasks = Number(dashboard.total_tasks || 0);
  const completed = Number(dashboard.completed || 0);
  const pending = Number(dashboard.pending || 0);
  const inProgress = Number(dashboard.in_progress || 0);
  const completionRate = totalTasks ? Math.round((completed / totalTasks) * 100) : 0;
  const priorityCounts = {
    High: allTasks.filter(task => task.priority === 'High').length,
    Medium: allTasks.filter(task => task.priority === 'Medium').length,
    Low: allTasks.filter(task => task.priority === 'Low').length
  };
  const maxPriorityTasks = Math.max(1, ...Object.values(priorityCounts));
  const projectsWithProgress = projects.map(project => {
    const projectTasks = allTasks.filter(task => Number(task.project_id) === Number(project.id));
    const done = projectTasks.filter(task => task.status === 'Completed').length;
    return { ...project, taskCount: projectTasks.length, done, progress: projectTasks.length ? Math.round(done / projectTasks.length * 100) : 0 };
  }).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 6);
  const projectCards = projects.map(project => {
    const related = allTasks.filter(task => Number(task.project_id) === Number(project.id));
    const done = related.filter(task => task.status === 'Completed').length;
    const active = related.filter(task => task.status === 'In Progress').length;
    return { ...project, taskCount: related.length, done, active, progress: related.length ? Math.round(done / related.length * 100) : 0 };
  }).filter(project => `${project.name} ${project.description || ''}`.toLowerCase().includes(projectSearch.trim().toLowerCase()));
  const projectTaskCount = allTasks.length;
  const employeeDistribution = dashboard.employee_distribution || [];
  const maxEmployeeTasks = Math.max(
    1, ...employeeDistribution.map(item => Number(item.tasks || 0))
  );

  const share = count => totalTasks ? Math.round((count / totalTasks) * 100) : 0;
  const completedEnd = totalTasks ? (completed / totalTasks) * 100 : 0;
  const progressEnd = totalTasks ? ((completed + inProgress) / totalTasks) * 100 : 0;
  const slices = [
    { label: 'Completed', status: 'Completed', count: completed, color: '#20a779', tone: 'green', start: 0, end: completedEnd },
    { label: 'In progress', status: 'In Progress', count: inProgress, color: '#5486df', tone: 'blue', start: completedEnd, end: progressEnd },
    { label: 'Pending', status: 'Todo', count: pending, color: '#f0a64b', tone: 'orange', start: progressEnd, end: totalTasks ? 100 : 0 }
  ];
  const focused = slices.find(slice => slice.status === activeSlice);
  const hoverProps = status => ({
    onMouseEnter: () => setActiveSlice(status),
    onMouseLeave: () => setActiveSlice(null),
    onFocus: () => setActiveSlice(status),
    onBlur: () => setActiveSlice(null)
  });

  const team = employees.map(person => {
    const mine = allTasks.filter(task => Number(task.employee_id) === Number(person.id));
    const done = mine.filter(task => task.status === 'Completed').length;
    const active = mine.filter(task => task.status === 'In Progress').length;
    const todo = mine.filter(task => task.status === 'Todo').length;
    const progress = mine.length ? Math.round((done / mine.length) * 100) : 0;
    return { ...person, mine, done, active, todo, progress };
  });
  const visibleTeam = team.filter(person =>
    `${person.name} ${person.email || ''}`.toLowerCase().includes(teamSearch.trim().toLowerCase())
  );
  const profile = team.find(person => person.id === profileId);
  const previewName = employeeForm.name.trim();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  function showEmployeeTasks(employeeId) {
    setFilters(current => ({
      ...current,
      status: '',
      search: '',
      employee_id: String(employeeId),
      project_id: '',
      sort_by: 'created_at',
      order: 'desc'
    }));
    setProfileId(null);
    setPage('Tasks');
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand-mark">W</div>
        <h2>WorkBoard</h2>
        <p>WORKSPACE</p>
        {['Dashboard', 'Projects', 'Tasks', 'Employees', 'Issues'].map(item => (
          <button
            key={item}
            className={page === item ? 'selected' : ''}
            onClick={() => navigateToPage(item)}
          >
            <span className="nav-dot">{{
              Dashboard: '▦',
Projects: '▣',
Tasks: '✓',
Employees: '♙',
Issues: '⚠'
            }[item]}</span>
            {item}
          </button>
        ))}
        <div className="sidebar-footer">
          <span className="online-dot" /> Workspace active
          <small>Project & Task Manager</small>
        </div>
      </aside>

      <main className="content">
                <button className="logout-button" onClick={onLogout}>Log out</button>
        <header>
          <div>
            <span>WORKSPACE / {page.toUpperCase()}</span>
            <h1>{page === 'Dashboard' ? 'Dashboard overview' : page}</h1>
            <p className="page-subtitle">
              {page === 'Dashboard'
                ? 'Track your projects, tasks and team progress.'
                : `Manage your workspace ${page.toLowerCase()}.`}
            </p>
          </div>
          <div className="header-actions">
          <button className="theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>
          <div className="profile-chip"><span>{(user?.username || 'A').charAt(0).toUpperCase()}</span><div><b>{user?.username || 'Admin'}</b><small>Administrator</small></div></div>
          </div>
        </header>

        <div className="toasts">
          {notice && <div className="toast notice" role="status"><span>✅ {notice}</span><button aria-label="Close message" onClick={() => setNotice('')}>×</button><i /></div>}
          {error && <div className="toast error" role="alert"><span>⚠️ {error}</span><button aria-label="Close message" onClick={() => setError('')}>×</button><i /></div>}
        </div>

        {page === 'Dashboard' && (
          <section className="dashboard-page">
            <div className="hero">
              <div>
                <h2>{greeting} 👋</h2>
                {/* <p>{totalTasks ? `${completed} of ${totalTasks} tasks are done. ${inProgress} in progress and ${pending} waiting.` : 'Create a project and add your first task to get started.'}</p> */}
<div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
  <button
    className="hero-button"
    onClick={() => navigateToPage('Projects')}
  >
    ＋ New project
  </button>

  <button
    className="hero-button"
    onClick={() => navigateToPage('Tasks')}
  >
    ＋ New task
  </button>

  <button
    className="hero-button"
    onClick={() => navigateToPage('Employees')}
  >
    ＋ New employee
  </button>
</div>

              </div>
              <div className="hero-team">
                <Ring value={completionRate} label="complete" />
                <div className="avatar-stack">
                  {team.slice(0, 6).map(person => (
                    <button key={person.id} title={person.name} aria-label={`Open ${person.name}'s profile`} onClick={() => setProfileId(person.id)}>
                      <Avatar name={person.name} />
                    </button>
                  ))}
                  {team.length > 6 && <button onClick={() => navigateToPage('Employees')}>+{team.length - 6}</button>}
                </div>
              </div>
            </div>

            <div className="stats">
              <Stat label="Total projects" value={dashboard.total_projects} icon="▣" tone="blue" onClick={() => setPage('Projects')} />
              <Stat label="Total tasks" value={totalTasks} icon="☷" tone="purple" onClick={() => showTasks('')} />
              <Stat label="Completed" value={completed} icon="✓" tone="green" onClick={() => showTasks('Completed')} />
              <Stat label="Pending" value={pending} icon="◷" tone="orange" onClick={() => showTasks('Todo')} />
              <Stat label="In progress" value={inProgress} icon="↗" tone="cyan" onClick={() => showTasks('In Progress')} />
            </div>

            <div className="dashboard-grid">
              <Panel title="Task status" subtitle="Click a status to view its tasks" className="status-panel">
                <div className="status-layout">
                  <div className="donut-wrap">
                    <svg className="donut-svg" viewBox="0 0 140 140" role="group" aria-label="Task status chart">
                      <circle className="donut-base" cx="70" cy="70" r="56" />
                      {slices.filter(slice => slice.end > slice.start).map(slice => (
                        <circle
                          key={slice.status}
                          className={`donut-slice ${activeSlice === slice.status ? 'active' : ''} ${activeSlice && activeSlice !== slice.status ? 'dimmed' : ''}`}
                          cx="70" cy="70" r="56" pathLength="100"
                          stroke={slice.color}
                          strokeDasharray={`${slice.end - slice.start} ${100 - (slice.end - slice.start)}`}
                          strokeDashoffset={-slice.start}
                          transform="rotate(-90 70 70)"
                          tabIndex="0" role="button"
                          aria-label={`${slice.label}: ${slice.count} tasks`}
                          onClick={() => showTasks(slice.status)}
                          onKeyDown={e => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              showTasks(slice.status);
                            }
                          }}
                          {...hoverProps(slice.status)}
                        >
                          <title>{`${slice.label}: ${slice.count} (${share(slice.count)}%)`}</title>
                        </circle>
                      ))}
                    </svg>
                    <div className="donut-center">
                      <strong style={{ color: focused?.color }}>{focused ? focused.count : totalTasks}</strong>
                      <span>{focused ? `${focused.label} · ${share(focused.count)}%` : 'Total tasks'}</span>
                    </div>
                  </div>
                  <div className="status-legend">
                    {slices.map(slice => (
                      <button key={slice.status} className={activeSlice === slice.status ? 'active' : ''} onClick={() => showTasks(slice.status)} {...hoverProps(slice.status)}>
                        <i className={`legend-dot ${slice.tone}`} /><span>{slice.label}</span><b>{slice.count}</b>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="completion-line">
                  <div><span>Overall completion</span><b>{completionRate}%</b></div>
                  <div className="progress-track"><i style={{ width: `${completionRate}%` }} /></div>
                </div>
              </Panel>

              <Panel title="Team workload" subtitle="Tasks assigned to each employee" className="workload-panel">
                {!employeeDistribution.length ? <Empty /> : (
                  <div className="workload-list">
                    {employeeDistribution.map(item => (
                      <div className="workload-item hover-row" key={item.employee} data-tip={`${share(Number(item.tasks || 0))}% of all tasks`}>
                        <div className="workload-heading"><span>{item.employee}</span><b>{item.tasks} tasks</b></div>
                        <div className="progress-track"><i style={{ width: `${Number(item.tasks || 0) / maxEmployeeTasks * 100}%` }} /></div>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>

            <div className="dashboard-grid insights-grid">
              <Panel title="Task priority" subtitle="Distribution across all tasks">
                {!allTasks.length ? <Empty /> : (
                  <div className="priority-chart">
                    {Object.entries(priorityCounts).map(([priority, count]) => (
                      <div className="priority-row hover-row" key={priority} data-tip={`${Math.round(count / allTasks.length * 100)}% of all tasks`}>
                        <div className="priority-heading"><span>{priority}</span><b>{count}</b></div>
                        <div className="progress-track"><i className={`priority-fill ${priority.toLowerCase()}`} style={{ width: `${count / maxPriorityTasks * 100}%` }} /></div>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>

              <Panel title="Project progress" subtitle="Completion based on completed tasks">
                {!projectsWithProgress.length ? <Empty /> : (
                  <div className="project-progress-list">
                    {projectsWithProgress.map(project => (
                      <button className="project-progress-item" key={project.id} onClick={() => showProjectTasks(project.id)}>
                        <span className="project-progress-title"><b>{project.name}</b><small>{project.done} of {project.taskCount} tasks completed</small></span>
                        <span className="project-progress-percent">{project.progress}% <em>→</em></span>
                        <span className="progress-track"><i style={{ width: `${project.progress}%` }} /></span>
                      </button>
                    ))}
                  </div>
                )}
              </Panel>
            </div>

           
          </section>
        )}

        {page === 'Projects' && (
          <section className="workspace-page projects-page">
            <div className="workspace-hero project-hero">
              <div><span className="eyebrow">WORKSPACE / PROJECTS</span><h2>Build something great.</h2><p>Organise your work, monitor delivery and keep every project moving.</p></div>
              <button className="primary" onClick={() => document.getElementById('project-create-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>＋ Create project</button>
            </div>
            <div className="workspace-stats project-stats">
              <button className="workspace-stat stat-blue" onClick={() => setProjectSearch('')}><span>All projects</span><strong>{projects.length}</strong><small>Across your workspace</small></button>
              <button className="workspace-stat stat-purple" onClick={() => setProjectSearch('')}><span>Tasks planned</span><strong>{projectTaskCount}</strong><small>Across all projects</small></button>
              <button className="workspace-stat stat-green" onClick={() => showTasks('Completed')}><span>Tasks completed</span><strong>{completed}</strong><small>{completionRate}% overall completion</small></button>
              <button className="workspace-stat stat-orange" onClick={() => showTasks('In Progress')}><span>In progress</span><strong>{inProgress}</strong><small>Tasks currently active</small></button>
            </div>
            <nav className="workspace-tabs" aria-label="Project navigation">
              <button className="active" onClick={() => setProjectSearch('')}>▦ Overview</button>
              <button onClick={() => setPage('Tasks')}>✓ Tasks</button>
              <button onClick={() => setPage('Employees')}>♙ Team</button>
              <span>Manage your project portfolio</span>
            </nav>
            <div className="project-toolbar"><div><h2>Your projects</h2><p>{projectCards.length} project{projectCards.length === 1 ? '' : 's'} shown</p></div><input aria-label="Search projects" placeholder="⌕ Search projects..." value={projectSearch} onChange={e => setProjectSearch(e.target.value)} /></div>
            <div className="project-card-grid">
              {projectCards.map(project => (
                <article className="project-dashboard-card" key={project.id}>
                  <div className="project-card-top"><span className="project-symbol">▣</span><span className="project-tag">PROJECT</span></div>
                  <h3>{project.name}</h3><p>{project.description || 'No project description has been added yet.'}</p>
                  <div className="project-card-metrics"><span><b>{project.taskCount}</b> Tasks</span><span><b>{project.done}</b> Completed</span><span><b>{project.active}</b> Active</span></div>
                  <div className="project-card-progress"><div><span>Completion</span><b>{project.progress}%</b></div><div className="progress-track"><i style={{ width: `${project.progress}%` }} /></div></div>
                  <div className="project-card-actions"><button className="project-open" onClick={() => showProjectTasks(project.id)}>View tasks →</button><button title="Edit project" onClick={() => editProject(project)}>✎</button><button className="project-delete" title="Delete project" onClick={() => removeProject(project.id)}>⌫</button></div>
                </article>
              ))}
              {!projectCards.length && <div className="project-empty"><span>▣</span><b>{projects.length ? 'No matching projects' : 'Your workspace starts here'}</b><p>{projects.length ? 'Try another project name.' : 'Create your first project to start organising tasks.'}</p></div>}
            </div>
            <div className="two-col project-create-row">
            <Panel title="Create project" subtitle="Add a new project to your workspace">
              <form id="project-create-form" onSubmit={submitProject}>
                <Field label="Project name"><input required maxLength="160" value={projectForm.name} onChange={e => setProjectForm({ ...projectForm, name: e.target.value })} /></Field>
                <Field label="Description"><textarea value={projectForm.description} onChange={e => setProjectForm({ ...projectForm, description: e.target.value })} /></Field>
                <button className="primary">Create project</button>
              </form>
            </Panel>
            </div>
          </section>
        )}

        {page === 'Tasks' && (
          <section className="workspace-page tasks-page">
            <div className="workspace-hero task-hero">
              <div><span className="eyebrow">WORKSPACE / TASKS</span><h2>Make progress, one task at a time.</h2><p>Plan, assign and track your team's work from one place.</p></div>
              <button className="primary" onClick={() => document.getElementById('task-create-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>＋ Add new task</button>
            </div>
            <div className="workspace-stats task-stats">
              <button className="workspace-stat stat-blue" onClick={() => setFilters(f => ({ ...f, status: '', project_id: '', employee_id: '' }))}><span>Total tasks</span><strong>{totalTasks}</strong><small>All tasks in workspace</small></button>
              <button className="workspace-stat stat-orange" onClick={() => setFilters(f => ({ ...f, status: 'Todo' }))}><span>To do</span><strong>{pending}</strong><small>Waiting to be started</small></button>
              <button className="workspace-stat stat-purple" onClick={() => setFilters(f => ({ ...f, status: 'In Progress' }))}><span>In progress</span><strong>{inProgress}</strong><small>Currently being worked on</small></button>
              <button className="workspace-stat stat-green" onClick={() => setFilters(f => ({ ...f, status: 'Completed' }))}><span>Completed</span><strong>{completed}</strong><small>Successfully finished</small></button>
            </div>
            <nav className="workspace-tabs" aria-label="Task navigation">
              <button className={!filters.status ? 'active' : ''} onClick={() => setFilters(f => ({ ...f, status: '' }))}>☷ All tasks</button>
              <button className={filters.status === 'Todo' ? 'active' : ''} onClick={() => setFilters(f => ({ ...f, status: 'Todo' }))}>◷ To do</button>
              <button className={filters.status === 'In Progress' ? 'active' : ''} onClick={() => setFilters(f => ({ ...f, status: 'In Progress' }))}>↗ In progress</button>
              <button className={filters.status === 'Completed' ? 'active' : ''} onClick={() => setFilters(f => ({ ...f, status: 'Completed' }))}>✓ Completed</button>
              <span>Switch views and update task progress</span>
            </nav>
            <Panel title="Create task" subtitle="Add a task and assign it to a project or employee">
              <form id="task-create-form" className="task-form" onSubmit={submitTask}>
                <Field label="Task title"><input required value={taskForm.title} onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} /></Field>
                <Field label="Project"><select required value={taskForm.project_id} onChange={e => setTaskForm({ ...taskForm, project_id: e.target.value })}><option value="">Choose project</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
                <Field label="Assign employee"><select value={taskForm.employee_id} onChange={e => setTaskForm({ ...taskForm, employee_id: e.target.value })}><option value="">Unassigned</option>{employees.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
                <Field label="Priority"><select value={taskForm.priority} onChange={e => setTaskForm({ ...taskForm, priority: e.target.value })}>{['Low', 'Medium', 'High'].map(x => <option key={x}>{x}</option>)}</select></Field>
                <Field label="Description"><input value={taskForm.description} onChange={e => setTaskForm({ ...taskForm, description: e.target.value })} /></Field>
                <Field label="Status"><select value={taskForm.status} onChange={e => setTaskForm({ ...taskForm, status: e.target.value })}>{['Todo', 'In Progress', 'Completed'].map(x => <option key={x}>{x}</option>)}</select></Field>
                <button className="primary">Add task</button>
              </form>
            </Panel>
            <Panel title={`Tasks (${tasks.length})`}>
              <div className="filters">
                <input placeholder="Search task or keyword" value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })} />
                <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}><option value="">All statuses</option>{['Todo', 'In Progress', 'Completed'].map(x => <option key={x}>{x}</option>)}</select>
                <select value={filters.project_id} onChange={e => setFilters({ ...filters, project_id: e.target.value })}><option value="">All projects</option>{projects.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                <select value={filters.employee_id} onChange={e => setFilters({ ...filters, employee_id: e.target.value })}><option value="">All employees</option>{employees.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                <select value={filters.sort_by} onChange={e => setFilters({ ...filters, sort_by: e.target.value })}><option value="created_at">Creation date</option><option value="priority">Priority</option></select>
                <select value={filters.order} onChange={e => setFilters({ ...filters, order: e.target.value })}><option value="desc">Descending</option><option value="asc">Ascending</option></select>
              </div>
              <div className="view-toggle">
                {['Board', 'Table'].map(view => (
                  <button key={view} className={taskView === view ? 'on' : ''} onClick={() => setTaskView(view)}>{view}</button>
                ))}
                <button onClick={() => exportTasksCsv(tasks, employees)} disabled={!tasks.length}>⬇ Export CSV</button>
                {taskView === 'Board' && <small>Drag a card to another column to change its status</small>}
              </div>
              {taskView === 'Board'
                ? <TaskBoard tasks={tasks} employees={employees} onUpdate={updateTask} onDelete={removeTask} />
                : <TaskTable tasks={tasks} employees={employees} onUpdate={updateTask} onDelete={removeTask} />}
            </Panel>
          </section>
        )}

        {page === 'Employees' && (
  <section className="people-page">
    <Panel title="Add employee" subtitle="The card on the right previews the new profile">
      <div className="add-row">
        <form onSubmit={submitEmployee}>
          <Field label="Employee name">
            <input
              required
              value={employeeForm.name}
              onChange={e => setEmployeeForm({ ...employeeForm, name: e.target.value })}
            />
          </Field>

          <Field label="Email">
            <input
              type="email"
              value={employeeForm.email}
              onChange={e => setEmployeeForm({ ...employeeForm, email: e.target.value })}
            />
          </Field>

          <Field label="Password (8 or more characters)">
            <input
              type="password"
              required
              minLength="8"
              autoComplete="new-password"
              value={employeeForm.password}
              onChange={e =>
                setEmployeeForm({ ...employeeForm, password: e.target.value })
              }
            />
          </Field>

          <button className="primary">Add employee</button>
        </form>

        <div className="preview-card">
          <Avatar name={previewName || '?'} large />
          <b>{previewName || 'New teammate'}</b>
          <span>{employeeForm.email || 'email@company.com'}</span>
        </div>
      </div>
    </Panel>

            <div className="people-toolbar">
              <h2>Your team ({employees.length})</h2>
              <input aria-label="Search team" placeholder="Search by name or email" value={teamSearch} onChange={e => setTeamSearch(e.target.value)} />
            </div>

            {!visibleTeam.length ? <Empty /> : (
              <div className="people-grid">
                {visibleTeam.map(person => (
                  <button className="person-card" key={person.id} onClick={() => setProfileId(person.id)} style={{ '--hue': hueFor(person.name) }}>
                    <span className="person-cover" />
                    <Avatar name={person.name} large />
                    <b>{person.name}</b>
                    <span className="person-email">{person.email || 'No email'}</span>
                    <span className="person-about">{describe(person)}</span>
                    <span className="person-numbers">
                      <span><strong>{person.mine.length}</strong>Tasks</span>
                      <span><strong>{person.active}</strong>Active</span>
                      <span><strong>{person.done}</strong>Done</span>
                    </span>
                    <span className="progress-track"><i style={{ width: `${person.progress}%` }} /></span>
                    <span className="person-open">View profile →</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

                {page === 'Issues' && (
          <section className="workspace-page issues-page">
            <div className="workspace-hero">
              <div>
                <span className="eyebrow">WORKSPACE / ISSUES</span>
                <h2>Track and resolve issues.</h2>
                <p>Report problems, assign employees and monitor resolutions.</p>
              </div>
            </div>

            <Panel title="Raise a new issue" subtitle="Report a project problem">
              <form className="issue-form" onSubmit={submitIssue}>
                <Field label="Issue title">
                  <input
                    required
                    maxLength="200"
                    placeholder="Enter issue title"
                    value={issueForm.title}
                    onChange={e => setIssueForm({
                      ...issueForm,
                      title: e.target.value
                    })}
                  />
                </Field>

                <Field label="Description">
                  <textarea
                    placeholder="Describe the issue"
                    value={issueForm.description}
                    onChange={e => setIssueForm({
                      ...issueForm,
                      description: e.target.value
                    })}
                  />
                </Field>

                                <Field label="Project">
                  <select
                    required
                    value={issueForm.project_id}
                    onChange={e => setIssueForm({
                      ...issueForm,
                      project_id: e.target.value,
                      task_id: ''
                    })}
                  >
                    <option value="">Select project</option>
                    {projects.map(project => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </Field>
                                <Field label="Link to task (Optional)">
                  <select
                    value={issueForm.task_id}
                    onChange={e => setIssueForm({
                      ...issueForm,
                      task_id: e.target.value
                    })}
                  >
                    <option value="">No task linked</option>
                    {tasks
                      .filter(task =>
                        String(task.project_id) === String(issueForm.project_id)
                      )
                      .map(task => (
                        <option key={task.id} value={task.id}>
                          {task.title}
                        </option>
                      ))}
                  </select>
                </Field>

                <Field label="Assign employee">
                  <select
                    value={issueForm.assigned_employee_id}
                    onChange={e => setIssueForm({
                      ...issueForm,
                      assigned_employee_id: e.target.value
                    })}
                  >
                    <option value="">Unassigned</option>
                    {employees.map(employee => (
                      <option key={employee.id} value={employee.id}>
                        {employee.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Priority">
                  <select
                    value={issueForm.priority}
                    onChange={e => setIssueForm({
                      ...issueForm,
                      priority: e.target.value
                    })}
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </Field>

                <button className="primary" type="submit">
                  Raise Issue
                </button>
              </form>
            </Panel>

            <Panel
              title={`Reported Issues (${issues.length})`}
              subtitle="Manage and track reported problems"
            >
              {!issues.length ? (
                <Empty />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Issue</th>
                        <th>Project</th>
                        <th>Linked Task</th>
                        <th>Assigned employee</th>
                        <th>Priority</th>
                        <th>Status</th>
                        <th>Created</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {issues.map(issue => (
                        <tr key={issue.id}>
                          <td>
                            <b>{issue.title}</b>
                            <small>{issue.description || 'No description'}</small>
                          </td>
                          <td>
                            {projects.find(p => Number(p.id) === Number(issue.project_id))?.name || 'Unknown'}
                          </td>
                          <td>
                            {tasks.find(task =>
                              Number(task.id) === Number(issue.task_id)
                            )?.title || 'No task linked'}
                          </td>
                          <td>
                            <select
                              value={issue.assigned_employee_id ?? ''}
                              onChange={e => updateIssue(issue.id, {
                                assigned_employee_id: e.target.value
                                  ? Number(e.target.value)
                                  : null
                              })}
                            >
                              <option value="">Unassigned</option>
                              {employees.map(employee => (
                                <option key={employee.id} value={employee.id}>
                                  {employee.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
  <select
    value={issue.priority}
    onChange={e => updateIssue(issue.id, {
      priority: e.target.value
    })}
  >
    {['Critical', 'High', 'Medium', 'Low'].map(priority => (
      <option key={priority} value={priority}>
        {priority}
      </option>
    ))}
  </select>
</td>
                          <td>
                            <select
                              value={issue.status}
                              onChange={e => updateIssue(issue.id, {
                                status: e.target.value
                              })}
                            >
                              {['Open', 'In Progress', 'Resolved', 'Closed'].map(status => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            {new Date(issue.created_at).toLocaleDateString()}
                          </td>
                          <td>
                            <button
                              className="danger-text"
                              onClick={() => removeIssue(issue.id)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </section>
        )}

        {profile && (
          <ProfileDrawer person={profile} onClose={() => setProfileId(null)} onUpdate={updateTask} onViewTasks={() => showEmployeeTasks(profile.id)} />
        )}
                
      </main>
    </div>
  );
}

function Panel({ title, subtitle, children, className = '' }) {
  return <div className={`panel ${className}`}><div className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div></div>{children}</div>;
}
function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}
function useCountUp(target, duration = 700) {
  const [value, setValue] = useState(0);
  const current = useRef(0);
  useEffect(() => {
    const from = current.current;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame;
    let start;
    function tick(time) {
      start ??= time;
      const t = reduceMotion ? 1 : Math.min(1, (time - start) / duration);
      current.current = Math.round(from + (target - from) * (1 - (1 - t) ** 3));
      setValue(current.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}
function trackPointer(e) {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`);
}
function Stat({ label, value, icon, tone, onClick, detail }) {
  const shown = useCountUp(Number(value ?? 0));
  return (
    <button className={`stat stat-${tone}`} onClick={onClick} onMouseMove={trackPointer} disabled={!onClick} title={onClick ? `View ${label.toLowerCase()}` : detail || label}>
      <span className="stat-top"><span>{label}</span><i>{icon}</i></span>
      <strong>{shown}</strong>
      <small>{detail || 'View details'} {onClick && <span>→</span>}</small>
    </button>
  );
}
function Empty() {
  return <p className="empty">No records found yet.</p>;
}
function TaskTable({ tasks, employees, onUpdate, onDelete }) {
  if (!tasks.length) return <Empty />;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Task</th><th>Project</th><th>Employee</th><th>Priority</th><th>Status</th><th>Created</th><th>Action</th></tr></thead>
        <tbody>{tasks.map(task => (
          <tr key={task.id}>
            <td><b>{task.title}</b><small>{task.description}</small></td>
            <td>{task.project_name}</td>
            <td><select value={task.employee_id ?? ''} onChange={e => onUpdate(task.id, { employee_id: e.target.value ? Number(e.target.value) : null })}><option value="">Unassigned</option>{employees.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></td>
            <td><span className={`priority ${(task.priority || 'medium').toLowerCase()}`}>{task.priority}</span></td>
            <td><select value={task.status} onChange={e => onUpdate(task.id, { status: e.target.value })}>{['Todo', 'In Progress', 'Completed'].map(x => <option key={x}>{x}</option>)}</select></td>
            <td>{new Date(task.created_at).toLocaleDateString()}</td>
            <td><button className="danger-text" onClick={() => onDelete(task.id)}>Delete</button></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

const STATUSES = ['Todo', 'In Progress', 'Completed'];
function csvCell(value) {
  let text = String(value ?? '');
  // Stops Excel from running user-typed text as a formula
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
function exportTasksCsv(tasks, employees) {
  const header = ['Task', 'Description', 'Project', 'Employee', 'Priority', 'Status', 'Created'];
  const rows = tasks.map(task => [
    task.title,
    task.description,
    task.project_name,
    employees.find(x => Number(x.id) === Number(task.employee_id))?.name || 'Unassigned',
    task.priority,
    task.status,
    new Date(task.created_at).toLocaleDateString()
  ]);
  const csv = [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
  // The leading BOM lets Excel read non-English characters correctly
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tasks.csv';
  link.click();
  URL.revokeObjectURL(url);
}
function hueFor(name) {
  return [...name].reduce((total, letter) => total + letter.charCodeAt(0) * 37, 0) % 360;
}
function describe(person) {
  const first = person.name.trim().split(/\s+/)[0];
  if (!person.mine.length) return `${first} has no tasks yet and is ready for new work.`;
  if (person.done === person.mine.length) return `${first} has completed every assigned task.`;
  return `${first} has ${person.active} in progress, ${person.todo} to do and ${person.done} completed.`;
}
function Avatar({ name, large }) {
  return <span className={`avatar ${large ? 'large' : ''}`} style={{ '--hue': hueFor(name) }}>{name.trim().charAt(0).toUpperCase()}</span>;
}
function Ring({ value, label }) {
  return <span className="ring" style={{ '--value': value }}><span><b>{value}%</b>{label && <small>{label}</small>}</span></span>;
}
function ProfileDrawer({ person, onClose, onUpdate, onViewTasks }) {
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer" role="dialog" aria-modal="true" aria-label={`${person.name} profile`} style={{ '--hue': hueFor(person.name) }} onClick={e => e.stopPropagation()}>
        <div className="drawer-cover"><button autoFocus aria-label="Close profile" onClick={onClose}>×</button></div>
        <Avatar name={person.name} large />
        <h2>{person.name}</h2>
        <p>{person.email ? <a href={`mailto:${person.email}`}>{person.email}</a> : 'No email'}</p>
        <p className="person-about">{describe(person)}</p>
        <Ring value={person.progress} label="done" />
        <h3>Assigned tasks</h3>
        {!person.mine.length ? <Empty /> : person.mine.map(task => (
          <div className="drawer-task" key={task.id}>
            <span><b>{task.title}</b><small>{task.priority} priority</small></span>
            <select aria-label={`Status of ${task.title}`} value={task.status} onChange={e => onUpdate(task.id, { status: e.target.value })}>{STATUSES.map(x => <option key={x}>{x}</option>)}</select>
          </div>
        ))}
        <button className="primary" onClick={onViewTasks}>Open in Tasks page</button>
      </div>
    </div>
  );
}
function TaskBoard({ tasks, employees, onUpdate, onDelete }) {
  const [over, setOver] = useState('');
  function drop(e, status) {
    e.preventDefault();
    setOver('');
    const task = tasks.find(item => String(item.id) === e.dataTransfer.getData('text/plain'));
    if (task && task.status !== status) onUpdate(task.id, { status });
  }
  return (
    <div className="board">
      {STATUSES.map(status => {
        const column = tasks.filter(task => task.status === status);
        return (
          <div key={status} className={`column ${over === status ? 'over' : ''}`} onDragOver={e => { e.preventDefault(); setOver(status); }} onDragLeave={() => setOver('')} onDrop={e => drop(e, status)}>
            <h3>{status}<span>{column.length}</span></h3>
            {column.map(task => (
              <article className="task-card" key={task.id} draggable onDragStart={e => e.dataTransfer.setData('text/plain', String(task.id))}>
                <span className={`priority ${(task.priority || 'medium').toLowerCase()}`}>{task.priority}</span>
                <b>{task.title}</b>
                {task.description && <p>{task.description}</p>}
                <small>{task.project_name}</small>
                <select aria-label={`Assignee of ${task.title}`} value={task.employee_id ?? ''} onChange={e => onUpdate(task.id, { employee_id: e.target.value ? Number(e.target.value) : null })}><option value="">Unassigned</option>{employees.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                <select aria-label={`Status of ${task.title}`} value={task.status} onChange={e => onUpdate(task.id, { status: e.target.value })}>{STATUSES.map(x => <option key={x}>{x}</option>)}</select>
                <button className="danger-text" onClick={() => onDelete(task.id)}>Delete</button>
              </article>
            ))}
            {!column.length && <p className="empty">Drop tasks here</p>}
          </div>
        );
      })}
    </div>
  );
}

// Authentication wrapper: checks the saved session before showing the application.

// Authentication wrapper: synchronizes login across browser tabs.
export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Check the existing login when the application opens.
  useEffect(() => {
    let active = true;

    async function checkSession() {
      const token = getToken();

      if (!token) {
        if (active) {
          setUser(null);
          setAuthLoading(false);
        }
        return;
      }

      try {
        const data = await api.me();

        // Avoid using an old response if another tab changed the login.
        if (active && getToken() === token) {
          setUser(data.user || data.profile || data);
        }
      } catch {
        if (active && getToken() === token) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, []);

  // Detect login or logout changes made in another browser tab.
  useEffect(() => {
    let active = true;

    async function handleStorageChange(event) {
      if (event.key !== 'auth_token') return;

      // Another tab logged out.
      if (!event.newValue) {
        setUser(null);
        return;
      }

      // Another tab logged in with a new token.
      try {
        const data = await api.me();

        // Make sure this response belongs to the latest login.
        if (active && getToken() === event.newValue) {
          setUser(data.user || data.profile || data);
        }
      } catch {
        if (active && getToken() === event.newValue) {
          setUser(null);
          setToken(null);
        }
      }
    }

    window.addEventListener('storage', handleStorageChange);

    return () => {
      active = false;
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Handle expired sessions.
  useEffect(() => {
    function handleExpiredSession() {
      setUser(null);
      setToken(null);
    }

    window.addEventListener('auth-logout', handleExpiredSession);

    return () => {
      window.removeEventListener('auth-logout', handleExpiredSession);
    };
  }, []);

  // Login.
  async function handleLogin(credentials) {
    const data = await api.login(credentials);

    if (!data.token) {
      throw new Error('Login response did not contain a session token.');
    }

    setToken(data.token);
    setUser(data.user || data.profile || data);
  }

  // Logout.
  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // Clear the local session even if the server session has expired.
    }

    setToken(null);
    setUser(null);
  }

  if (authLoading) {
    return <div className="auth-loading">Checking login...</div>;
  }

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  if (String(user.role || '').toLowerCase() === 'employee') {
    return <EmployeeDashboard user={user} onLogout={handleLogout} />;
  }

  return <DashboardApp user={user} onLogout={handleLogout} />;
}


 


function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('admin');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onLogin({ username: username.trim(), password, role });
    } catch (err) {
      setError(err.message || 'Unable to log in.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <nav className="login-navbar">
        <a className="login-nav-brand" href="/" aria-label="WorkBoard home">
          <span className="login-brand-mark">W</span>
          <span>WorkBoard</span>
        </a>
        <span className="login-nav-note">Project &amp; Task Management</span>
      </nav>

      <main className="login-main">
        <section className="login-welcome">
          <span className="login-eyebrow">WELCOME TO YOUR WORKSPACE</span>
          <h1>Plan work.<br />Track progress.</h1>
          <p>Keep projects organised, manage tasks and stay connected with your team — all in one place.</p>
          <div className="login-feature-cards">
            <article className="login-feature-card">
              <span className="login-feature-icon">▣</span>
              <div><strong>Projects</strong><small>Keep work organised</small></div>
            </article>
            <article className="login-feature-card">
              <span className="login-feature-icon">✓</span>
              <div><strong>Tasks</strong><small>Track every activity</small></div>
            </article>
            <article className="login-feature-card">
              <span className="login-feature-icon">♙</span>
              <div><strong>Team</strong><small>Work better together</small></div>
            </article>
          </div>
        </section>

        <form className="login-card" onSubmit={submit}>
          <div className="login-card-heading">
            <h2>Sign in</h2>
            <p>Enter your account details to continue.</p>
          </div>

          <label htmlFor="login-role">Login as</label>
          <div className="role-switch" role="group" aria-label="Choose login role">
            <button type="button" className={role === 'admin' ? 'on' : ''} aria-pressed={role === 'admin'} onClick={() => setRole('admin')}>Admin</button>
            <button type="button" className={role === 'employee' ? 'on' : ''} aria-pressed={role === 'employee'} onClick={() => setRole('employee')}>Employee</button>
          </div>

          <label htmlFor="login-username">Username</label>
          <input
            id="login-username"
            autoComplete="username"
            required
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="Enter your username"
          />

          <label htmlFor="login-password">Password</label>
          <div className="login-password-wrap">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
            />
            <button type="button" className="login-show-password" onClick={() => setShowPassword(value => !value)}>
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>

          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="primary login-submit" type="submit" disabled={loading || !username.trim() || !password}>
            {loading ? 'Signing in…' : `Sign in as ${role === 'admin' ? 'Admin' : 'Employee'}`}
          </button>
          <p className="login-help">Use the username and password provided by your administrator.</p>
        </form>
      </main>

      <footer className="login-footer">© {new Date().getFullYear()} WorkBoard · Simple work management</footer>
    </div>
  );
}

function EmployeeDashboard({ user, onLogout }) {
  const [tasks, setTasks] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [expandedTask, setExpandedTask] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [notifications, setNotifications] = useState([]);
const [unreadCount, setUnreadCount] = useState(0);
const [showNotifications, setShowNotifications] = useState(false);
const [currentPassword, setCurrentPassword] = useState('');
const [newPassword, setNewPassword] = useState('');
const [confirmPassword, setConfirmPassword] = useState('');
const [passwordMessage, setPasswordMessage] = useState('');
const [passwordError, setPasswordError] = useState('');
const [changingPassword, setChangingPassword] = useState(false);

const [issueForm, setIssueForm] = useState({
  title: '',
  description: '',
  project_id: '',
  task_id: '',
  priority: 'Medium'
});

const [submittingIssue, setSubmittingIssue] = useState(false);
const [issueError, setIssueError] = useState('');

async function handleChangePassword(e) {
  e.preventDefault();

  setPasswordError('');
  setPasswordMessage('');

  if (newPassword !== confirmPassword) {
    setPasswordError('New password and confirm password do not match.');
    return;
  }

  if (newPassword.length < 8) {
    setPasswordError('New password must be at least 8 characters.');
    return;
  }

  if (currentPassword === newPassword) {
    setPasswordError('New password must be different from the current password.');
    return;
  }

  try {
    setChangingPassword(true);

    const result = await api.changePassword({
      current_password: currentPassword,
      new_password: newPassword
    });

    setPasswordMessage(result.message || 'Password changed successfully.');

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  } catch (err) {
    setPasswordError(err.message || 'Unable to change password.');
  } finally {
    setChangingPassword(false);
  }
}

  async function loadMyTasks(showRefresh = false) {
    setError('');
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const records = await api.tasks({});
      setTasks(Array.isArray(records) ? records : []);
    } catch (err) {
      setError(err.message || 'Could not load your tasks.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }
  async function loadMyIssues() {
  try {
    const records = await api.issues();
    setIssues(Array.isArray(records) ? records : []);
  } catch (err) {
    console.error('Could not load your issues:', err);
  }
}
  async function handleCreateIssue(e) {
  e.preventDefault();

  setIssueError('');
  setNotice('');

  if (!issueForm.project_id) {
    setIssueError('Please select a project.');
    return;
  }

  try {
    setSubmittingIssue(true);

    const payload = {
      title: issueForm.title,
      description: issueForm.description,
      project_id: Number(issueForm.project_id),
      task_id: issueForm.task_id
        ? Number(issueForm.task_id)
        : null,
      priority: issueForm.priority
    };

    await api.createIssue(payload);

    setIssueForm({
      title: '',
      description: '',
      project_id: '',
      task_id: '',
      priority: 'Medium'
    });

    await loadMyIssues();

    setNotice('Issue raised successfully.');
  } catch (err) {
    setIssueError(err.message || 'Could not raise the issue.');
  } finally {
    setSubmittingIssue(false);
  }
}
  async function loadNotifications() {
  try {
    const records = await api.notifications();
    const count = await api.unreadNotificationCount();

    setNotifications(Array.isArray(records) ? records : []);
    setUnreadCount(count.unread_count || 0);
  } catch (err) {
    console.error('Could not load notifications:', err);
  }
}

  useEffect(() => {
  loadMyTasks();
  loadMyIssues();
  loadNotifications();
}, []);

  async function changeStatus(taskId, status) {
    setError('');
    setNotice('');
    try {
      await api.updateTask(taskId, { status });
      setTasks(current => current.map(task => task.id === taskId ? { ...task, status } : task));
      setNotice('Task status updated successfully.');
    } catch (err) {
      setError(err.message || 'Could not update the task.');
    }
  }

  const completed = tasks.filter(task => task.status === 'Completed').length;
  const inProgress = tasks.filter(task => task.status === 'In Progress').length;
  const pending = tasks.filter(task => task.status === 'Todo').length;
  const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const criticalIssues = issues.filter(issue => issue.priority === 'Critical').length;
const highIssues = issues.filter(issue => issue.priority === 'High').length;
const mediumIssues = issues.filter(issue => issue.priority === 'Medium').length;
const lowIssues = issues.filter(issue => issue.priority === 'Low').length;
  const filters = [
    { label: 'All', count: tasks.length },
    { label: 'Todo', title: 'To Do', count: pending },
    { label: 'In Progress', count: inProgress },
    { label: 'Completed', count: completed }
  ];
  const visibleTasks = tasks.filter(task => {
    const matchesFilter = activeFilter === 'All' || task.status === activeFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [task.title, task.description, task.project_name, task.priority]
      .some(value => String(value || '').toLowerCase().includes(term));
    return matchesFilter && matchesSearch;
  });

  if (showProfile) {
  return (
    <div className="employee-page">
      <header className="employee-header">
        <div>
          <div className="employee-brand"><span>W</span> WorkBoard</div>
          <p>My Profile</p>
        </div>

        <button
          className="employee-logout"
          type="button"
          onClick={() => setShowProfile(false)}
        >
          ← Back to Workspace
        </button>
      </header>

      <main className="employee-main">
        <section className="employee-profile-section">
          <h1>My Profile</h1>
          <p>Manage your personal account and security settings.</p>

          <div className="employee-profile-details">
            <p><strong>Employee name:</strong> {user.name || user.username}</p>
            <p><strong>Username:</strong> {user.username}</p>
            <p><strong>Role:</strong> Employee</p>
          </div>

          <form onSubmit={handleChangePassword}>
            <h2>Change Password</h2>

            <label>
              Current password
              <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
            </label>

            <label>
              New password
              <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} minLength={8} required />
            </label>

            <label>
              Confirm new password
              <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} minLength={8} required />
            </label>

            {passwordError && <p className="employee-error">{passwordError}</p>}
            {passwordMessage && <p className="employee-notice">{passwordMessage}</p>}

            <button type="submit" disabled={changingPassword}>
              {changingPassword ? 'Changing password...' : 'Update password'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

return (
    <div className="employee-page">
      <header className="employee-header">
        <div>
          <div className="employee-brand"><span>W</span> WorkBoard</div>
          <p>Employee workspace</p>
        </div>
        <div className="employee-header-right">
          <div className="employee-header-right">
 <div className="employee-user-chip">
  <span className="employee-avatar">
    {(user.name || user.username || 'E').charAt(0).toUpperCase()}
  </span>
  <span>
    <small>Signed in as</small>
    <b>{user.name || user.username}</b>
  </span>
</div>

<button
  type="button"
  className="notification-bell"
  onClick={() => setShowNotifications(!showNotifications)}
  title="Notifications"
>
  🔔
  {unreadCount > 0 && (
    <span className="notification-badge">
      {unreadCount}
    </span>
  )}
</button>

  <button
    className="employee-logout"
    type="button"
    onClick={() => {
      setShowProfile(true);
      setPasswordMessage('');
      setPasswordError('');
    }}
  >
    Profile
  </button>

  <button className="employee-logout" onClick={onLogout}>
    Log out <span>↗</span>
  </button>
</div>
        </div>
      </header>
      {showNotifications && (
        <div className="notification-panel">
          <div className="notification-panel-header">
            <h3>Notifications</h3>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await api.markAllNotificationsRead();
                  loadNotifications();
                }}
              >
                Mark all as read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="notification-empty">No notifications yet.</p>
          ) : (
            notifications.map((notification) => (
              <div
                key={notification.id}
                className={`notification-item ${notification.is_read ? '' : 'unread'}`}
              >
                <p>{notification.message}</p>
                <small>
                  {new Date(notification.created_at).toLocaleString()}
                </small>

                <div className="notification-actions">
                  {!notification.is_read && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.markNotificationRead(notification.id);
                        loadNotifications();
                      }}
                    >
                      Mark as read
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteNotification(notification.id);
                      loadNotifications();
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <main className="employee-main">
        
        <section className="employee-welcome-row">
          <div>
            <span className="employee-eyebrow">YOUR WORKSPACE</span>
            <h1>Good to see you, {user.name || user.username} <span>👋</span></h1>
            <p className="employee-intro">Here’s your task overview. Stay focused and keep your work moving.</p>
          </div>
          <button className="employee-refresh" onClick={() => loadMyTasks(true)} disabled={refreshing || loading}>
            <span className={refreshing ? 'employee-spin' : ''}>↻</span> {refreshing ? 'Refreshing...' : 'Refresh tasks'}
          </button>
        </section>

        <section className="employee-stats" aria-label="Task summary">
          <div className="employee-stat-card stat-total"><span className="employee-stat-icon">▤</span><span className="employee-stat-label">Total tasks</span><strong>{tasks.length}</strong><small>Assigned to you</small></div>
          <div className="employee-stat-card stat-pending"><span className="employee-stat-icon">◷</span><span className="employee-stat-label">To do</span><strong>{pending}</strong><small>Waiting to start</small></div>
          <div className="employee-stat-card stat-progress"><span className="employee-stat-icon">↗</span><span className="employee-stat-label">In progress</span><strong>{inProgress}</strong><small>Currently working on</small></div>
          <div className="employee-stat-card stat-completed"><span className="employee-stat-icon">✓</span><span className="employee-stat-label">Completed</span><strong>{completed}</strong><small>Successfully finished</small></div>
        </section>

        <section className="employee-progress-panel">
          <div className="employee-progress-copy"><div><b>Your overall progress</b><p>Keep going — every completed task counts.</p></div><strong>{progress}%</strong></div>
          <div className="employee-progress-track"><span style={{ width: `${progress}%` }} /></div>
          <div className="employee-progress-foot"><span>{completed} of {tasks.length} tasks completed</span><span>{tasks.length - completed} remaining</span></div>
        </section>

                <section className="employee-stats" aria-label="Issue severity summary">
          <div className="employee-stat-card stat-pending">
            <span className="employee-stat-label">Critical Issues</span>
            <strong>{criticalIssues}</strong>
            <small>Immediate attention</small>
          </div>

          <div className="employee-stat-card stat-progress">
            <span className="employee-stat-label">High Issues</span>
            <strong>{highIssues}</strong>
            <small>High priority</small>
          </div>

          <div className="employee-stat-card stat-total">
            <span className="employee-stat-label">Medium Issues</span>
            <strong>{mediumIssues}</strong>
            <small>Normal attention</small>
          </div>

          <div className="employee-stat-card stat-completed">
            <span className="employee-stat-label">Low Issues</span>
            <strong>{lowIssues}</strong>
            <small>Lower priority</small>
          </div>
        </section>

        {notice && <p className="employee-notice" role="status">✓ {notice}</p>}
        {error && <p className="employee-error" role="alert">{error}</p>}

        <section className="employee-tasks-section">
          <div className="employee-tasks-heading"><div><h2>My tasks</h2><p>Review your assignments and update their progress.</p></div><span className="employee-task-count">{visibleTasks.length} shown</span></div>
          <div className="employee-task-toolbar">
            <div className="employee-filter-tabs" role="tablist" aria-label="Filter tasks">
              {filters.map(filter => <button key={filter.label} type="button" role="tab" aria-selected={activeFilter === filter.label} className={activeFilter === filter.label ? 'active' : ''} onClick={() => setActiveFilter(filter.label)}>{filter.title || filter.label}<span>{filter.count}</span></button>)}
            </div>
            <label className="employee-search"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search your tasks..." aria-label="Search your tasks" />{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search">×</button>}</label>
          </div>

          {loading ? <div className="employee-loading"><span className="employee-loader" />Loading your tasks...</div> : !visibleTasks.length ? (
            <div className="employee-empty"><span>{tasks.length ? '⌕' : '✓'}</span><h3>{tasks.length ? 'No matching tasks' : 'You’re all caught up!'}</h3><p>{tasks.length ? 'Try another filter or search term.' : 'There are no tasks assigned to you right now. New assignments will appear here.'}</p>{(search || activeFilter !== 'All') && <button onClick={() => { setSearch(''); setActiveFilter('All'); }}>Clear filters</button>}</div>
          ) : (
            <div className="employee-task-list">
              {visibleTasks.map(task => (
                <article className={`employee-task-card ${task.status === 'Completed' ? 'is-completed' : ''}`} key={task.id}>
                  <div className="employee-task-card-top">
                    <div className="employee-task-info">
                      <div className="employee-task-tags"><span className={`priority ${(task.priority || 'medium').toLowerCase()}`}>{task.priority || 'Medium'} priority</span><span className={`employee-status-pill ${task.status === 'Completed' ? 'done' : task.status === 'In Progress' ? 'working' : 'todo'}`}>{task.status === 'Todo' ? 'To Do' : task.status}</span></div>
                      <h3>{task.title}</h3>
                      <p>{task.description || 'No description provided.'}</p>
                      <small><span>▣</span> {task.project_name || 'No project specified'}</small>
                    </div>
                    <div className="employee-task-actions">
                      <label className="employee-status-field"><span>Update status</span><select value={task.status} onChange={e => changeStatus(task.id, e.target.value)}><option value="Todo">To Do</option><option value="In Progress">In Progress</option><option value="Completed">Completed</option></select></label>
                      <button className="employee-details-toggle" type="button" onClick={() => setExpandedTask(expandedTask === task.id ? null : task.id)}>{expandedTask === task.id ? 'Hide details' : 'View details'} <span>{expandedTask === task.id ? '⌃' : '⌄'}</span></button>
                    </div>
                  </div>
                  {expandedTask === task.id && <div className="employee-task-details"><div><small>TASK ID</small><b>#{task.id}</b></div><div><small>PROJECT</small><b>{task.project_name || 'Not specified'}</b></div><div><small>PRIORITY</small><b>{task.priority || 'Medium'}</b></div><div><small>CURRENT STATUS</small><b>{task.status === 'Todo' ? 'To Do' : task.status}</b></div></div>}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Employee Issue Management */}
        <section className="employee-tasks-section">
          <div className="employee-tasks-heading">
            <div>
              <h2>Raise an Issue</h2>
              <p>Report a problem related to your project.</p>
            </div>
          </div>

          <form onSubmit={handleCreateIssue}>
            <label>
              Issue title
              <input
                type="text"
                value={issueForm.title}
                onChange={e => setIssueForm({
                  ...issueForm,
                  title: e.target.value
                })}
                placeholder="Enter issue title"
                required
              />
            </label>

            <label>
              Description
              <textarea
                value={issueForm.description}
                onChange={e => setIssueForm({
                  ...issueForm,
                  description: e.target.value
                })}
                placeholder="Describe the issue"
                rows={4}
              />
            </label>

            <label>
              Project
              <select
                value={issueForm.project_id}
                onChange={e => setIssueForm({
                  ...issueForm,
                  project_id: e.target.value,
                  task_id: ''
                })}
                required
              >
                <option value="">Select project</option>

                {[...new Map(
                  tasks.map(task => [
                    task.project_id,
                    {
                      id: task.project_id,
                      name: task.project_name
                    }
                  ])
                ).values()].map(project => (
                  <option key={project.id} value={project.id}>
                    {project.name || `Project ${project.id}`}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Link to task (Optional)
              <select
                value={issueForm.task_id}
                onChange={e => setIssueForm({
                  ...issueForm,
                  task_id: e.target.value
                })}
              >
                <option value="">No task linked</option>

                {tasks
                  .filter(task =>
                    String(task.project_id) === String(issueForm.project_id)
                  )
                  .map(task => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
              </select>
            </label>

            <label>
              Severity
              <select
                value={issueForm.priority}
                onChange={e => setIssueForm({
                  ...issueForm,
                  priority: e.target.value
                })}
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </label>

            {issueError && (
              <p className="employee-error">{issueError}</p>
            )}

            <button type="submit" disabled={submittingIssue}>
              {submittingIssue ? 'Submitting...' : 'Raise Issue'}
            </button>
          </form>
        </section>

        {/* Employee's Issues */}
        <section className="employee-tasks-section">
          <div className="employee-tasks-heading">
            <div>
              <h2>My Issues</h2>
              <p>Track issues reported by you or assigned to you.</p>
            </div>
            <span className="employee-task-count">
              {issues.length} issues
            </span>
          </div>

          {issues.length === 0 ? (
            <div className="employee-empty">
              <h3>No issues found</h3>
              <p>You have not reported or received any issues.</p>
            </div>
          ) : (
            <div className="employee-task-list">
              {issues.map(issue => (
                <article className="employee-task-card" key={issue.id}>
                  <div className="employee-task-info">
                    <div className="employee-task-tags">
                      <span className={`priority ${(issue.priority || 'medium').toLowerCase()}`}>
                        {issue.priority} severity
                      </span>

                      <span className="employee-status-pill">
                        {issue.status}
                      </span>
                    </div>

                    <h3>{issue.title}</h3>

                    <p>{issue.description || 'No description provided.'}</p>

                    <small>
                      Project: {
                        tasks.find(task =>
                          Number(task.project_id) === Number(issue.project_id)
                        )?.project_name || `Project ${issue.project_id}`
                      }
                    </small>

                    <small>
                      Linked task: {
                        issue.task_id
                          ? tasks.find(task =>
                              Number(task.id) === Number(issue.task_id)
                            )?.title || `Task ${issue.task_id}`
                          : 'No task linked'
                      }
                    </small>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="employee-footer">WorkBoard <span>·</span> Your work, organized.</footer>
      </main>
    </div>
  );
}
