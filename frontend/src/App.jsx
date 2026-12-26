import { useEffect, useRef, useState } from 'react';
import { api } from './services/api';

const EMPTY_PROJECT = { name: '', description: '' };
const EMPTY_EMPLOYEE = { name: '', email: '' };
const EMPTY_TASK = {
  title: '', description: '', project_id: '', employee_id: '',
  status: 'Todo', priority: 'Medium'
};

export default function App() {
  const [page, setPage] = useState('Dashboard');
  const [dashboard, setDashboard] = useState({});
  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [allTasks, setAllTasks] = useState([]);
  const [projectForm, setProjectForm] = useState(EMPTY_PROJECT);
  const [employeeForm, setEmployeeForm] = useState(EMPTY_EMPLOYEE);
  const [taskForm, setTaskForm] = useState(EMPTY_TASK);
  const [filters, setFilters] = useState({
    search: '', status: '', employee_id: '', project_id: '',
    sort_by: 'created_at', order: 'desc'
  });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [activeSlice, setActiveSlice] = useState(null);
  const [profileId, setProfileId] = useState(null);
  const [teamSearch, setTeamSearch] = useState('');
  const [taskView, setTaskView] = useState('Board');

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

  useEffect(() => { loadBase(); }, []);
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
      ...taskForm,
      project_id: Number(taskForm.project_id),
      employee_id: taskForm.employee_id ? Number(taskForm.employee_id) : null
    };
    await run(() => api.createTask(payload), 'Task created successfully');
    setTaskForm(EMPTY_TASK);
  }

  async function updateTask(id, data) {
    await run(() => api.updateTask(id, data), 'Task updated successfully');
  }

  async function removeTask(id) {
    if (window.confirm('Delete this task?')) {
      await run(() => api.deleteTask(id), 'Task deleted');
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
        {['Dashboard', 'Projects', 'Tasks', 'Employees'].map(item => (
          <button
            key={item}
            className={page === item ? 'selected' : ''}
            onClick={() => setPage(item)}
          >
            <span className="nav-dot">{{
              Dashboard: '▦', Projects: '▣', Tasks: '✓', Employees: '♙'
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
          <div className="profile-chip"><span>TM</span><div><b>Team Manager</b><small>Workspace</small></div></div>
        </header>

        {notice && <div className="notice">{notice}<button onClick={() => setNotice('')}>×</button></div>}
        {error && <div className="error">{error}<button onClick={() => setError('')}>×</button></div>}

        {page === 'Dashboard' && (
          <section className="dashboard-page">
            <div className="hero">
              <div>
                <h2>{greeting} 👋</h2>
                <p>{totalTasks ? `${completed} of ${totalTasks} tasks are done. ${inProgress} in progress and ${pending} waiting.` : 'Create a project and add your first task to get started.'}</p>
                <button className="hero-button" onClick={() => setPage('Projects')}>＋ New project</button>
              </div>
              <div className="hero-team">
                <Ring value={completionRate} label="complete" />
                <div className="avatar-stack">
                  {team.slice(0, 6).map(person => (
                    <button key={person.id} title={person.name} aria-label={`Open ${person.name}'s profile`} onClick={() => setProfileId(person.id)}>
                      <Avatar name={person.name} />
                    </button>
                  ))}
                  {team.length > 6 && <button onClick={() => setPage('Employees')}>+{team.length - 6}</button>}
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

            <Panel title="Quick actions" subtitle="Jump straight into your daily work">
              <div className="quick-actions">
                <button onClick={() => setPage('Projects')}><span className="quick-icon blue-bg">＋</span><span><b>Create project</b><small>Start a new project</small></span><strong>→</strong></button>
                <button onClick={() => setPage('Tasks')}><span className="quick-icon purple-bg">✓</span><span><b>Add task</b><small>Plan your next activity</small></span><strong>→</strong></button>
                <button onClick={() => setPage('Employees')}><span className="quick-icon green-bg">♙</span><span><b>Add employee</b><small>Grow your team</small></span><strong>→</strong></button>
              </div>
            </Panel>
          </section>
        )}

        {page === 'Projects' && (
          <section className="two-col">
            <Panel title="Create project">
              <form onSubmit={submitProject}>
                <Field label="Project name"><input required maxLength="160" value={projectForm.name} onChange={e => setProjectForm({ ...projectForm, name: e.target.value })} /></Field>
                <Field label="Description"><textarea value={projectForm.description} onChange={e => setProjectForm({ ...projectForm, description: e.target.value })} /></Field>
                <button className="primary">Create project</button>
              </form>
            </Panel>
            <Panel title={`Projects (${projects.length})`}>
              {!projects.length ? <Empty /> : projects.map(project => (
                <div className="project" key={project.id}>
                  <Ring value={allTasks.length ? Math.round(allTasks.filter(t => Number(t.project_id) === Number(project.id) && t.status === 'Completed').length / Math.max(1, allTasks.filter(t => Number(t.project_id) === Number(project.id)).length) * 100) : 0} />
                  <div className="project-info"><b>{project.name}</b><p>{project.description || 'No description'}</p><small>{new Date(project.created_at).toLocaleDateString()}</small></div>
                  <div className="actions">
                    <button onClick={() => showProjectTasks(project.id)}>Tasks</button>
                    <button onClick={() => editProject(project)}>Edit</button>
                    <button className="danger" onClick={() => removeProject(project.id)}>Delete</button>
                  </div>
                </div>
              ))}
            </Panel>
          </section>
        )}

        {page === 'Tasks' && (
          <section>
            <Panel title="Create task">
              <form className="task-form" onSubmit={submitTask}>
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
                  <Field label="Employee name"><input required value={employeeForm.name} onChange={e => setEmployeeForm({ ...employeeForm, name: e.target.value })} /></Field>
                  <Field label="Email"><input type="email" value={employeeForm.email} onChange={e => setEmployeeForm({ ...employeeForm, email: e.target.value })} /></Field>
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