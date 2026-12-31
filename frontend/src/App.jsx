import { useEffect, useRef, useState } from 'react';
import { api, getToken, setToken } from './services/api';

const STATUSES = ['Todo', 'In Progress', 'Completed'];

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
const EMPTY_EMPLOYEE_ISSUE = {
  title: '',
  description: '',
  project_id: '',
  task_id: '',
  priority: 'Medium'
};

function useNotifications({
  pollInterval = 0,
  onError,
  errorLabel = 'Could not load notifications:'
} = {}) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);

  async function loadNotifications() {
    try {
      const records = await api.notifications();
      const count = await api.unreadNotificationCount();

      setNotifications(Array.isArray(records) ? records : []);
      setUnreadCount(count.unread_count || 0);
    } catch (err) {
      console.error(errorLabel, err);
    }
  }

  async function runNotificationAction(action) {
    try {
      await action();
      await loadNotifications();
    } catch (err) {
      if (onError) onError(err.message);
    }
  }

  useEffect(() => {
    loadNotifications();

    if (!pollInterval) return;

    const interval = setInterval(loadNotifications, pollInterval);
    return () => clearInterval(interval);
  }, [pollInterval]);

  return {
    notifications,
    unreadCount,
    showNotifications,
    setShowNotifications,
    markAllRead: () => runNotificationAction(() => api.markAllNotificationsRead()),
    markRead: id => runNotificationAction(() => api.markNotificationRead(id)),
    deleteNotification: id => runNotificationAction(() => api.deleteNotification(id))
  };
}

function NotificationBell({ unreadCount, onClick }) {
  return (
    <button
      type="button"
      className="notification-bell"
      onClick={onClick}
      title="Notifications"
    >
      🔔
      {unreadCount > 0 && (
        <span className="notification-badge">
          {unreadCount}
        </span>
      )}
    </button>
  );
}

function NotificationPanel({
  notifications,
  unreadCount,
  onMarkAllRead,
  onMarkRead,
  onDelete
}) {
  return (
    <div className="notification-panel">
      <div className="notification-panel-header">
        <h3>Notifications</h3>

        {unreadCount > 0 && (
          <button type="button" onClick={onMarkAllRead}>
            Mark all as read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <p className="notification-empty">No notifications yet.</p>
      ) : (
        notifications.map(notification => (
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
                  onClick={() => onMarkRead(notification.id)}
                >
                  Mark as read
                </button>
              )}

              <button
                type="button"
                onClick={() => onDelete(notification.id)}
              >
                Delete
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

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
  // Issue details, comments and activity history
const [selectedIssue, setSelectedIssue] = useState(null);
const [issueComments, setIssueComments] = useState([]);
const [issueActivities, setIssueActivities] = useState([]);
const [commentText, setCommentText] = useState('');
const [loadingIssueDetails, setLoadingIssueDetails] = useState(false);
const [submittingComment, setSubmittingComment] = useState(false);
  const [allTasks, setAllTasks] = useState([]);
  const [projectForm, setProjectForm] = useState(EMPTY_PROJECT);
  const [showProjectModal, setShowProjectModal] = useState(false);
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

  if (pages[pageName]) {
    window.history.pushState({}, '', pages[pageName]);
    setPage(pageName);
  }
}

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [activeSlice, setActiveSlice] = useState(null);
  const [profileId, setProfileId] = useState(null);
  const [teamSearch, setTeamSearch] = useState('');
  const [projectSearch, setProjectSearch] = useState('');
  const [projectView, setProjectView] = useState('all');
  const [archivedProjects, setArchivedProjects] = useState([]);
  const [taskView, setTaskView] = useState('Board');

  // Attachment management
  const [showAttachmentModal, setShowAttachmentModal] = useState(false);
  const [attachmentTarget, setAttachmentTarget] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [attachmentLoading, setAttachmentLoading] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [attachmentPreviews, setAttachmentPreviews] = useState({});

  // Admin notification management
  const {
    notifications,
    unreadCount,
    showNotifications,
    setShowNotifications,
    markAllRead,
    markRead,
    deleteNotification
  } = useNotifications({
    pollInterval: 10000,
    onError: setError,
    errorLabel: 'Could not load admin notifications:'
  });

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

  async function openIssueDetails(issue) {
  setSelectedIssue(issue);
  setIssueComments([]);
  setIssueActivities([]);
  setCommentText('');
  setLoadingIssueDetails(true);
  setError('');

  try {
    const [comments, activities] = await Promise.all([
      api.issueComments(issue.id),
      api.issueActivity(issue.id)
    ]);

    setIssueComments(comments);
    setIssueActivities(activities);
  } catch (err) {
    setError(err.message);
  } finally {
    setLoadingIssueDetails(false);
  }
}

function closeIssueDetails() {
  setSelectedIssue(null);
  setIssueComments([]);
  setIssueActivities([]);
  setCommentText('');
}

async function submitIssueComment(e) {
  e.preventDefault();

  const comment = commentText.trim();

  if (!comment || !selectedIssue) return;

  setSubmittingComment(true);
  setError('');

  try {
    await api.addIssueComment(selectedIssue.id, { comment });

    setCommentText('');

    const [comments, activities] = await Promise.all([
      api.issueComments(selectedIssue.id),
      api.issueActivity(selectedIssue.id)
    ]);

    setIssueComments(comments);
    setIssueActivities(activities);

    setNotice('Comment added successfully');
  } catch (err) {
    setError(err.message);
  } finally {
    setSubmittingComment(false);
  }
}

  useEffect(() => { loadBase(); }, []);
  useEffect(() => { loadArchivedProjects(); }, []);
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

  async function runIssueAction(action, successMessage, onSuccess) {
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(successMessage);
      onSuccess?.();
      await loadIssues();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitProject(e) {
    e.preventDefault();

    setError('');
    setNotice('');

    try {
      await api.createProject(projectForm);
      setProjectForm(EMPTY_PROJECT);
      setShowProjectModal(false);
      setNotice('Project created successfully');
      await loadBase();
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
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
      employee_id: taskForm.employee_id
        ? Number(taskForm.employee_id)
        : null
    };

    await run(
      () => api.createTask(payload),
      'Task created successfully'
    );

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

    await runIssueAction(
      () => api.createIssue(payload),
      'Issue created successfully',
      () => setIssueForm(EMPTY_ISSUE)
    );
  }

  async function updateTask(id, data) {
    await run(() => api.updateTask(id, data), 'Task updated successfully');
  }

  async function updateIssue(id, data) {
    await runIssueAction(() => api.updateIssue(id, data), 'Issue updated successfully');
  }

  async function removeTask(id) {
    if (window.confirm('Delete this task?')) {
      await run(() => api.deleteTask(id), 'Task deleted');
    }
  }

  async function removeIssue(id) {
    if (window.confirm('Delete this issue?')) {
      await runIssueAction(() => api.deleteIssue(id), 'Issue deleted successfully');
    }
  }

  async function loadArchivedProjects() {
    try {
      const data = await api.projects(true);
      setArchivedProjects(data);
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeProject(id) {
    if (window.confirm('Delete this project and all its tasks?')) {
      await run(() => api.deleteProject(id), 'Project deleted');
    }
  }

  async function archiveProject(id) {
    if (window.confirm('Archive this project? You can restore it later.')) {
      try {
        await api.archiveProject(id);
        setNotice('Project archived successfully');
        await loadBase();
        await loadArchivedProjects();
      } catch (err) {
        setError(err.message);
      }
    }
  }

  async function restoreProject(id) {
    try {
      await api.restoreProject(id);
      setNotice('Project restored successfully');
      await loadBase();
      await loadArchivedProjects();
    } catch (err) {
      setError(err.message);
    }
  }

  function fetchAttachments(type, id) {
    return type === 'project'
      ? api.projectAttachments(id)
      : api.taskAttachments(id);
  }

  // Load attachments for a project or task
  async function openAttachments(type, id, name) {
    setAttachmentTarget({ type, id, name });
    setShowAttachmentModal(true);
    setAttachmentFile(null);
    setAttachments([]);
    setAttachmentLoading(true);

    try {
      setAttachments(await fetchAttachments(type, id));
    } catch (err) {
      setError(err.message);
    } finally {
      setAttachmentLoading(false);
    }
  }

  // Refresh attachment list
  async function reloadAttachments() {
    if (!attachmentTarget) return;
    setAttachments(await fetchAttachments(attachmentTarget.type, attachmentTarget.id));
  }

  // Upload attachment
  async function uploadAttachment() {
    if (!attachmentFile || !attachmentTarget) return;

    setError('');
    setNotice('');
    setAttachmentLoading(true);

    try {
      if (attachmentTarget.type === 'project') {
        await api.uploadProjectAttachment(attachmentTarget.id, attachmentFile);
      } else {
        await api.uploadTaskAttachment(attachmentTarget.id, attachmentFile);
      }

      setAttachmentFile(null);
      await reloadAttachments();
      setNotice('Attachment uploaded successfully');
    } catch (err) {
      setError(err.message);
    } finally {
      setAttachmentLoading(false);
    }
  }

  // Preview an image attachment
  async function previewAttachment(attachment) {
    try {
      const blob = await api.downloadAttachment(attachment.id);
      const url = URL.createObjectURL(blob);

      setAttachmentPreviews(current => ({
        ...current,
        [attachment.id]: url
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  // Download attachment
  async function downloadAttachment(attachment) {
    try {
      const blob = await api.downloadAttachment(attachment.id);
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.original_filename;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err.message);
    }
  }

  // Delete attachment
  async function deleteAttachment(id) {
    if (!window.confirm('Delete this attachment?')) return;

    try {
      await api.deleteAttachment(id);
      await reloadAttachments();
      setNotice('Attachment deleted successfully');
    } catch (err) {
      setError(err.message);
    }
  }

  // Close attachment window
  function closeAttachmentModal() {
    Object.values(attachmentPreviews).forEach(url => {
      URL.revokeObjectURL(url);
    });

    setAttachmentPreviews({});
    setAttachmentTarget(null);
    setAttachments([]);
    setAttachmentFile(null);
    setShowAttachmentModal(false);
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

  function openTasks(overrides = {}) {
    setFilters(current => ({
      ...current,
      status: '',
      search: '',
      employee_id: '',
      project_id: '',
      sort_by: 'created_at',
      order: 'desc',
      ...overrides
    }));
    setPage('Tasks');
  }

  function showTasks(status = '') {
    openTasks({ status });
  }

  function showProjectTasks(projectId) {
    openTasks({ project_id: String(projectId) });
  }

  function showEmployeeTasks(employeeId) {
    setProfileId(null);
    openTasks({ employee_id: String(employeeId) });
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
  const projectSource =
  projectView === 'archived'
    ? archivedProjects
    : projectView === 'all'
      ? [...projects, ...archivedProjects]
      : projects;

  const projectCards = projectSource.map(project => {
    const related = allTasks.filter(
      task => Number(task.project_id) === Number(project.id)
    );

    const done = related.filter(
      task => task.status === 'Completed'
    ).length;

    const active = related.filter(
      task => task.status === 'In Progress'
    ).length;

    return {
      ...project,
      taskCount: related.length,
      done,
      active,
      progress: related.length
        ? Math.round(done / related.length * 100)
        : 0
    };
  }).filter(project =>
    `${project.name} ${project.description || ''}`
      .toLowerCase()
      .includes(projectSearch.trim().toLowerCase())
  );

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
            onClick={() => navigateToPage(item)}
          >
            <span className="nav-dot">{{
              Dashboard: '▦',
              Projects: '▣',
              Tasks: '✓',
              Employees: '♙'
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
            <NotificationBell
              unreadCount={unreadCount}
              onClick={() => setShowNotifications(!showNotifications)}
            />
            <button className="theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
            </button>
            <div className="profile-chip"><span>{(user?.username || 'A').charAt(0).toUpperCase()}</span><div><b>{user?.username || 'Admin'}</b><small>Administrator</small></div></div>
          </div>
        </header>

        {showNotifications && (
          <NotificationPanel
            notifications={notifications}
            unreadCount={unreadCount}
            onMarkAllRead={markAllRead}
            onMarkRead={markRead}
            onDelete={deleteNotification}
          />
        )}

        <div className="toasts">
          {notice && <div className="toast notice" role="status"><span>✅ {notice}</span><button aria-label="Close message" onClick={() => setNotice('')}>×</button><i /></div>}
          {error && <div className="toast error" role="alert"><span>⚠️ {error}</span><button aria-label="Close message" onClick={() => setError('')}>×</button><i /></div>}
        </div>

        {page === 'Dashboard' && (
          <section className="dashboard-page">
            <div className="hero">
              <div>
                <h2>{greeting} 👋</h2>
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
              <button className="primary" onClick={() => setShowProjectModal(true)}>
                ＋ Create project
              </button>
            </div>
            <div className="workspace-stats project-stats">
              <button className="workspace-stat stat-blue" onClick={() => setProjectSearch('')}><span>All projects</span><strong>{projects.length}</strong><small>Across your workspace</small></button>
              <button className="workspace-stat stat-purple" onClick={() => setProjectSearch('')}><span>Tasks planned</span><strong>{projectTaskCount}</strong><small>Across all projects</small></button>
              <button className="workspace-stat stat-green" onClick={() => showTasks('Completed')}><span>Tasks completed</span><strong>{completed}</strong><small>{completionRate}% overall completion</small></button>
              <button className="workspace-stat stat-orange" onClick={() => showTasks('In Progress')}><span>In progress</span><strong>{inProgress}</strong><small>Tasks currently active</small></button>
            </div>
            <nav className="workspace-tabs" aria-label="Project navigation">
  <button
    className={projectView === 'all' ? 'active' : ''}
    onClick={() => {
  setProjectView('all');
  loadArchivedProjects();
}}
  >
    ▦ Overview
  </button>

  <button onClick={() => setPage('Tasks')}>✓ Tasks</button>
  <button onClick={() => setPage('Employees')}>♙ Team</button>
  <button onClick={() => setPage('Issues')}>⚑ Issues</button>

  <button
    className={projectView === 'active' ? 'active' : ''}
    onClick={() => setProjectView('active')}
  >
    Active Projects
  </button>

  <button
    className={projectView === 'archived' ? 'active' : ''}
    onClick={() => {
      setProjectView('archived');
      loadArchivedProjects();
    }}
  >
    Archived Projects
  </button>

  <span>Manage your project portfolio</span>
</nav>

            <div className="project-toolbar">
              <div>
                <h2>
  {projectView === 'all'
    ? 'All projects'
    : projectView === 'active'
      ? 'Active projects'
      : 'Archived projects'}
</h2>
                <p>{projectCards.length} project{projectCards.length === 1 ? '' : 's'} shown</p>
              </div>
              <input
                aria-label="Search projects"
                placeholder="⌕ Search projects..."
                value={projectSearch}
                onChange={e => setProjectSearch(e.target.value)}
              />
            </div>
            <div className="project-card-grid">
              {projectCards.map(project => (
                <article className="project-dashboard-card" key={project.id}>
                  <div className="project-card-top"><span className="project-symbol">▣</span><span className="project-tag">PROJECT</span></div>
                  <h3>{project.name}</h3><p>{project.description || 'No project description has been added yet.'}</p>
                  <div className="project-card-metrics"><span><b>{project.taskCount}</b> Tasks</span><span><b>{project.done}</b> Completed</span><span><b>{project.active}</b> Active</span></div>
                  <div className="project-card-progress"><div><span>Completion</span><b>{project.progress}%</b></div><div className="progress-track"><i style={{ width: `${project.progress}%` }} /></div></div>
                  <div className="project-card-actions">
                    <button
                      className="project-open"
                      onClick={() => showProjectTasks(project.id)}
                    >
                      View tasks →
                    </button>

                    <button
                      type="button"
                      onClick={() => openAttachments('project', project.id, project.name)}
                    >
                      Attachments
                    </button>

                    {!project.is_archived ? (
                      <>
                        <button
                          title="Edit project"
                          onClick={() => editProject(project)}
                        >
                          ✎
                        </button>

                        <button
                          type="button"
                          title="Archive project"
                          onClick={() => archiveProject(project.id)}
                        >
                          Archive
                        </button>

                        <button
                          className="project-delete"
                          title="Delete project"
                          onClick={() => removeProject(project.id)}
                        >
                          ⌫
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="project-open"
                        onClick={() => restoreProject(project.id)}
                      >
                        Restore
                      </button>
                    )}
                  </div>
                </article>
              ))}
              {!projectCards.length && <div className="project-empty"><span>▣</span><b>{projects.length ? 'No matching projects' : 'Your workspace starts here'}</b><p>{projects.length ? 'Try another project name.' : 'Create your first project to start organising tasks.'}</p></div>}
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
                <Field label="Status"><select value={taskForm.status} onChange={e => setTaskForm({ ...taskForm, status: e.target.value })}>{STATUSES.map(x => <option key={x}>{x}</option>)}</select></Field>
                <button className="primary">Add task</button>
              </form>
            </Panel>
            <Panel title={`Tasks (${tasks.length})`}>
              <div className="filters">
                <input placeholder="Search task or keyword" value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })} />
                <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}><option value="">All statuses</option>{STATUSES.map(x => <option key={x}>{x}</option>)}</select>
                <select value={filters.project_id} onChange={e => setFilters({ ...filters, project_id: e.target.value })}><option value="">All projects</option>{projects.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                <select value={filters.employee_id} onChange={e => setFilters({ ...filters, employee_id: e.target.value })}><option value="">All employees</option>{employees.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                <select value={filters.sort_by} onChange={e => setFilters({ ...filters, sort_by: e.target.value })}><option value="created_at">Creation date</option><option value="priority">Priority</option></select>
                <select value={filters.order} onChange={e => setFilters({ ...filters, order: e.target.value })}><option value="desc">Descending</option><option value="asc">Ascending</option></select>
              </div>
              <div className="view-toggle">
                {['Board', 'Table'].map(view => (
                  <button
                    key={view}
                    className={taskView === view ? 'on' : ''}
                    onClick={() => setTaskView(view)}
                  >
                    {view}
                  </button>
                ))}

                <button
                  onClick={() => exportTasksCsv(tasks, employees)}
                  disabled={!tasks.length}
                >
                  ⬇ Export CSV
                </button>

                <button
                  type="button"
                  className={taskView === 'Kanban' ? 'on' : ''}
                  onClick={() => setTaskView('Kanban')}
                >
                  ▦ Kanban Board
                </button>

                {taskView === 'Kanban' && (
                  <small>Drag and drop cards between columns to change their status.</small>
                )}
              </div>

              {taskView === 'Table' ? (
                <TaskTable
                  tasks={tasks}
                  employees={employees}
                  onUpdate={updateTask}
                  onDelete={removeTask}
                  onAttachments={task =>
                    openAttachments('task', task.id, task.title)
                  }
                />
              ) : (
                <TaskBoard
                  tasks={tasks}
                  employees={employees}
                  onUpdate={updateTask}
                  onDelete={removeTask}
                  onAttachments={task =>
                    openAttachments('task', task.id, task.title)
                  }
                  enableDragDrop={taskView === 'Kanban'}
                />
              )}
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
  <div className="issue-actions">
    <button
      type="button"
      className="secondary"
      onClick={() => openIssueDetails(issue)}
    >
      View Details
    </button>

    <button
      type="button"
      className="danger-text"
      onClick={() => removeIssue(issue.id)}
    >
      Delete
    </button>
  </div>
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


{selectedIssue && (
  <div
    className="issue-details-overlay"
    onClick={closeIssueDetails}
  >
    <div
      className="issue-details-modal"
      onClick={e => e.stopPropagation()}
    >
      <div className="issue-details-header">
        <div>
          <span className="eyebrow">ISSUE DETAILS</span>
          <h2>{selectedIssue.title}</h2>
        </div>

        <button
          type="button"
          className="project-modal-close"
          onClick={closeIssueDetails}
        >
          ×
        </button>
      </div>

      <div className="issue-details-info">
        <p>
          <strong>Description:</strong>{' '}
          {selectedIssue.description || 'No description'}
        </p>
        <p>
          <strong>Status:</strong> {selectedIssue.status}
        </p>
        <p>
          <strong>Priority:</strong> {selectedIssue.priority}
        </p>
        <p>
          <strong>Created:</strong>{' '}
          {new Date(selectedIssue.created_at).toLocaleString()}
        </p>
      </div>

      {loadingIssueDetails ? (
        <p>Loading issue details...</p>
      ) : (
        <>
          <section className="issue-comments-section">
            <h3>Comments ({issueComments.length})</h3>

            {issueComments.length === 0 ? (
              <p>No comments yet.</p>
            ) : (
              <div className="issue-comment-list">
                {issueComments.map(comment => (
                  <div className="issue-comment" key={comment.id}>
                    <strong>{comment.username || 'User'}</strong>
                    <p>{comment.comment}</p>
                    <small>
                      {new Date(comment.created_at).toLocaleString()}
                    </small>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={submitIssueComment}>
              <textarea
                required
                maxLength="5000"
                placeholder="Write a comment..."
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
              />

              <button
                type="submit"
                className="primary"
                disabled={submittingComment || !commentText.trim()}
              >
                {submittingComment ? 'Adding...' : 'Add Comment'}
              </button>
            </form>
          </section>

          <section className="issue-activity-section">
            <h3>Activity History ({issueActivities.length})</h3>

            {issueActivities.length === 0 ? (
              <p>No activity recorded yet.</p>
            ) : (
              <div className="issue-activity-list">
                {issueActivities.map(activity => (
                  <div className="issue-activity" key={activity.id}>
                    <strong>
                      {activity.username || 'System'}
                    </strong>
                    <p>{activity.description}</p>
                    <small>
                      {new Date(activity.created_at).toLocaleString()}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  </div>
)}


        {showProjectModal && (
          <div
            className="project-modal-overlay"
            onClick={() => setShowProjectModal(false)}
          >
            <div
              className="project-modal"
              onClick={e => e.stopPropagation()}
            >
              <div className="project-modal-header">
                <div>
                  <h2>Create New Project</h2>
                  <p>Add a new project to your workspace.</p>
                </div>

                <button
                  type="button"
                  className="project-modal-close"
                  onClick={() => setShowProjectModal(false)}
                >
                  ×
                </button>
              </div>

              <form onSubmit={submitProject}>
                <Field label="Project name">
                  <input
                    required
                    maxLength="160"
                    value={projectForm.name}
                    onChange={e =>
                      setProjectForm({
                        ...projectForm,
                        name: e.target.value
                      })
                    }
                  />
                </Field>

                <Field label="Description">
                  <textarea
                    value={projectForm.description}
                    onChange={e =>
                      setProjectForm({
                        ...projectForm,
                        description: e.target.value
                      })
                    }
                  />
                </Field>

                <div className="project-modal-actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setShowProjectModal(false)}
                  >
                    Cancel
                  </button>

                  <button type="submit" className="primary">
                    Create project
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showAttachmentModal && attachmentTarget && (
          <div
            className="attachment-modal-overlay"
            onClick={closeAttachmentModal}
          >
            <div
              className="attachment-modal"
              role="dialog"
              aria-modal="true"
              onClick={e => e.stopPropagation()}
            >
              <div className="attachment-modal-header">
                <div>
                  <h2>Attachments</h2>
                  <p>{attachmentTarget.name}</p>
                </div>

                <button
                  type="button"
                  onClick={closeAttachmentModal}
                >
                  ×
                </button>
              </div>

              <div className="attachment-upload">
                <label htmlFor="attachment-file">
                  Choose PDF or image
                </label>

                <input
                  id="attachment-file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,application/pdf,image/jpeg,image/png,image/gif,image/webp"
                  onChange={e =>
                    setAttachmentFile(e.target.files?.[0] || null)
                  }
                />

                <small>PDF, JPG, PNG, GIF or WEBP. Maximum 10 MB.</small>

                <button
                  type="button"
                  className="primary"
                  disabled={!attachmentFile || attachmentLoading}
                  onClick={uploadAttachment}
                >
                  Upload attachment
                </button>
              </div>

              <div className="attachment-list">
                <h3>Uploaded files</h3>

                {attachmentLoading && <p>Loading attachments...</p>}

                {!attachmentLoading && attachments.length === 0 && (
                  <p className="empty">No attachments uploaded yet.</p>
                )}

                {attachments.map(item => (
                  <div className="attachment-item" key={item.id}>
                    <div className="attachment-details">
                      <strong>{item.original_filename}</strong>
                      <small>
                        {(item.file_size / (1024 * 1024)).toFixed(2)} MB
                        {' · '}
                        {new Date(item.created_at).toLocaleDateString()}
                      </small>
                    </div>

                    <div className="attachment-actions">
                      {item.content_type.startsWith('image/') && (
                        <button
                          type="button"
                          onClick={() =>
                            attachmentPreviews[item.id]
                              ? setAttachmentPreviews(current => {
                                  const next = { ...current };
                                  URL.revokeObjectURL(next[item.id]);
                                  delete next[item.id];
                                  return next;
                                })
                              : previewAttachment(item)
                          }
                        >
                          {attachmentPreviews[item.id] ? 'Hide preview' : 'Preview'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => downloadAttachment(item)}
                      >
                        Download
                      </button>

                      <button
                        type="button"
                        className="danger-text"
                        onClick={() => deleteAttachment(item.id)}
                      >
                        Delete
                      </button>
                    </div>

                    {attachmentPreviews[item.id] && (
                      <img
                        className="attachment-preview"
                        src={attachmentPreviews[item.id]}
                        alt={item.original_filename}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {profile && (
          <ProfileDrawer
            person={profile}
            onClose={() => setProfileId(null)}
            onUpdate={updateTask}
            onViewTasks={() => showEmployeeTasks(profile.id)}
          />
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
function TaskTable({
  tasks,
  employees,
  onUpdate,
  onDelete,
  onAttachments
}) {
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
            <td><select value={task.status} onChange={e => onUpdate(task.id, { status: e.target.value })}>{STATUSES.map(x => <option key={x}>{x}</option>)}</select></td>
            <td>{new Date(task.created_at).toLocaleDateString()}</td>
            <td>
              <button
                type="button"
                onClick={() => onAttachments(task)}
              >
                Attachments
              </button>

              <button
                className="danger-text"
                onClick={() => onDelete(task.id)}
              >
                Delete
              </button>
            </td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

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
function TaskBoard({
  tasks,
  employees,
  onUpdate,
  onDelete,
  onAttachments,
  enableDragDrop = false
}) {
  const [over, setOver] = useState('');

  function drop(e, status) {
    e.preventDefault();
    setOver('');

    if (!enableDragDrop) return;

    const task = tasks.find(
      item => String(item.id) === e.dataTransfer.getData('text/plain')
    );

    if (task && task.status !== status) {
      onUpdate(task.id, { status });
    }
  }

  return (
    <div className="board">
      {STATUSES.map(status => {
        const column = tasks.filter(task => task.status === status);

        return (
          <div
            key={status}
            className={`column ${enableDragDrop && over === status ? 'over' : ''}`}
            onDragOver={enableDragDrop ? e => {
              e.preventDefault();
              setOver(status);
            } : undefined}
            onDragLeave={enableDragDrop ? () => setOver('') : undefined}
            onDrop={enableDragDrop ? e => drop(e, status) : undefined}
          >
            <h3>
              {status}
              <span>{column.length}</span>
            </h3>

            {column.map(task => (
              <article
                className="task-card"
                key={task.id}
                draggable={enableDragDrop}
                onDragStart={enableDragDrop ? e => {
                  e.dataTransfer.setData('text/plain', String(task.id));
                } : undefined}
              >
                <span className={`priority ${(task.priority || 'medium').toLowerCase()}`}>
                  {task.priority}
                </span>

                <b>{task.title}</b>

                {task.description && <p>{task.description}</p>}

                <small>{task.project_name}</small>

                <select
                  aria-label={`Assignee of ${task.title}`}
                  value={task.employee_id ?? ''}
                  onChange={e => onUpdate(task.id, {
                    employee_id: e.target.value ? Number(e.target.value) : null
                  })}
                >
                  <option value="">Unassigned</option>
                  {employees.map(x => (
                    <option key={x.id} value={x.id}>{x.name}</option>
                  ))}
                </select>

                <select
                  aria-label={`Status of ${task.title}`}
                  value={task.status}
                  onChange={e => onUpdate(task.id, { status: e.target.value })}
                >
                  {STATUSES.map(x => <option key={x}>{x}</option>)}
                </select>

                <button
                  type="button"
                  onClick={() => onAttachments(task)}
                >
                  Attachments
                </button>

                <button
                  className="danger-text"
                  onClick={() => onDelete(task.id)}
                >
                  Delete
                </button>
              </article>
            ))}

            {!column.length && <p className="empty">No tasks</p>}
          </div>
        );
      })}
    </div>
  );
}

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
    // Employee dashboard navigation
  const [activeSection, setActiveSection] = useState('Dashboard');

  // Employee issue details, comments and activity history
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [issueComments, setIssueComments] = useState([]);
  const [issueActivities, setIssueActivities] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [loadingIssueDetails, setLoadingIssueDetails] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [expandedTask, setExpandedTask] = useState(null);
  const {
    notifications,
    unreadCount,
    showNotifications,
    setShowNotifications,
    markAllRead,
    markRead,
    deleteNotification
  } = useNotifications();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const [issueForm, setIssueForm] = useState(EMPTY_EMPLOYEE_ISSUE);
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


  async function openIssueDetails(issue) {
    setSelectedIssue(issue);
    setIssueComments([]);
    setIssueActivities([]);
    setCommentText('');
    setLoadingIssueDetails(true);
    setError('');

    try {
      const [comments, activities] = await Promise.all([
        api.issueComments(issue.id),
        api.issueActivity(issue.id)
      ]);

      setIssueComments(comments);
      setIssueActivities(activities);
    } catch (err) {
      setError(err.message || 'Could not load issue details.');
    } finally {
      setLoadingIssueDetails(false);
    }
  }

  function closeIssueDetails() {
    setSelectedIssue(null);
    setIssueComments([]);
    setIssueActivities([]);
    setCommentText('');
  }

  async function submitIssueComment(e) {
    e.preventDefault();

    const comment = commentText.trim();

    if (!comment || !selectedIssue) return;

    setSubmittingComment(true);
    setError('');

    try {
      await api.addIssueComment(selectedIssue.id, { comment });

      setCommentText('');

      const [comments, activities] = await Promise.all([
        api.issueComments(selectedIssue.id),
        api.issueActivity(selectedIssue.id)
      ]);

      setIssueComments(comments);
      setIssueActivities(activities);
      setNotice('Comment added successfully.');
    } catch (err) {
      setError(err.message || 'Could not add comment.');
    } finally {
      setSubmittingComment(false);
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
      setIssueForm(EMPTY_EMPLOYEE_ISSUE);
      await loadMyIssues();
      setNotice('Issue raised successfully.');
    } catch (err) {
      setIssueError(err.message || 'Could not raise the issue.');
    } finally {
      setSubmittingIssue(false);
    }
  }

  useEffect(() => {
    loadMyTasks();
    loadMyIssues();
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
  return (
  <div className="employee-layout">
    <aside className="employee-sidebar">
      <div className="employee-sidebar-brand">
        <span>W</span>
        <div>
          <b>WorkBoard</b>
          <small>Employee Workspace</small>
        </div>
      </div>

      <nav className="employee-sidebar-nav">
        {[
          { label: 'Dashboard', icon: '▦' },
          { label: 'My Tasks', icon: '☷' },
          { label: 'Raise Issue', icon: '⚑' },
          { label: 'My Issues', icon: '◉' },
          { label: 'Profile', icon: '♙' }
        ].map(item => (
          <button
            key={item.label}
            type="button"
            className={activeSection === item.label ? 'active' : ''}
            onClick={() => {
              setActiveSection(item.label);
              if (item.label === 'Profile') {
                setPasswordMessage('');
                setPasswordError('');
              }
            }}
          >
            <span>{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>
    </aside>

    <div className="employee-workspace">
      <header className="employee-header">
        <div>
          <div className="employee-brand"><span>W</span> WorkBoard</div>
          <p>Employee workspace</p>
        </div>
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

          <NotificationBell
            unreadCount={unreadCount}
            onClick={() => setShowNotifications(!showNotifications)}
          />
          <button className="employee-logout" onClick={onLogout}>
            Log out <span>↗</span>
          </button>
        </div>
      </header>
      {showNotifications && (
        <NotificationPanel
          notifications={notifications}
          unreadCount={unreadCount}
          onMarkAllRead={markAllRead}
          onMarkRead={markRead}
          onDelete={deleteNotification}
        />
      )}

     <main className="employee-main">

  {activeSection === 'Dashboard' && (
    <>
      <section className="employee-welcome-row">
        <div>
            <span className="employee-eyebrow">YOUR WORKSPACE</span>
            <h1>Good to see you, {user.name || user.username} <span>👋</span></h1>
            <p className="employee-intro">Here’s your task overview. Stay focused and keep your work moving.</p>
          </div>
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
              </>
    )}


        {notice && <p className="employee-notice" role="status">✓ {notice}</p>}
        {error && <p className="employee-error" role="alert">{error}</p>}
        {activeSection === 'My Tasks' && (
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
                )}

        {activeSection === 'Raise Issue' && (
  <section className="raise-issue-page">

    <div className="raise-issue-heading">
      <div>
        <span className="employee-eyebrow">SUPPORT CENTER</span>
        <h1>Report an Issue <span>⚑</span></h1>
        <p>
          Something not working? Tell us about it and we'll help get it resolved.
        </p>
      </div>
      <div className="raise-issue-heading-icon">🛠️</div>
    </div>

    <div className="raise-issue-layout">

      <form className="raise-issue-form" onSubmit={handleCreateIssue}>

        <div className="raise-form-title">
          <div className="raise-form-icon">✎</div>
          <div>
            <h2>Issue Information</h2>
            <p>Provide the details so your team can investigate.</p>
          </div>
        </div>

        <div className="raise-form-group">
          <label htmlFor="employee-issue-title">
            Issue Title <span>*</span>
          </label>
          <input
            id="employee-issue-title"
            type="text"
            value={issueForm.title}
            onChange={e => setIssueForm({
              ...issueForm,
              title: e.target.value
            })}
            placeholder="E.g. Unable to access project dashboard"
            required
            maxLength={200}
          />
          <small>Give your issue a short, meaningful title.</small>
        </div>

        <div className="raise-form-group">
          <label htmlFor="employee-issue-description">
            Description
          </label>
          <textarea
            id="employee-issue-description"
            value={issueForm.description}
            onChange={e => setIssueForm({
              ...issueForm,
              description: e.target.value
            })}
            placeholder="Explain what happened, what you expected and any relevant details..."
            rows={5}
          />
          <small>
            Include useful information to help your team understand the problem.
          </small>
        </div>

        <div className="raise-form-divider" />

        <div className="raise-form-group">
          <label htmlFor="employee-issue-project">
            Related Project <span>*</span>
          </label>
          <select
            id="employee-issue-project"
            value={issueForm.project_id}
            onChange={e => setIssueForm({
              ...issueForm,
              project_id: e.target.value,
              task_id: ''
            })}
            required
          >
            <option value="">Choose a project</option>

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
        </div>

        <div className="raise-form-group">
          <label htmlFor="employee-issue-task">
            Link to Task <span className="optional-label">OPTIONAL</span>
          </label>
          <select
            id="employee-issue-task"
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
        </div>

        <div className="raise-form-divider" />

        <div className="raise-form-group">
          <label>Issue Severity <span>*</span></label>
          <p className="severity-help">
            Select how seriously this issue affects your work.
          </p>

          <div className="severity-selection">
            {[
              {
                value: 'Critical',
                icon: '🔴',
                description: 'Urgent attention'
              },
              {
                value: 'High',
                icon: '🟠',
                description: 'Major impact'
              },
              {
                value: 'Medium',
                icon: '🟡',
                description: 'Moderate impact'
              },
              {
                value: 'Low',
                icon: '🟢',
                description: 'Minor impact'
              }
            ].map(item => (
              <button
                key={item.value}
                type="button"
                className={`severity-option ${item.value.toLowerCase()} ${
                  issueForm.priority === item.value ? 'selected' : ''
                }`}
                onClick={() => setIssueForm({
                  ...issueForm,
                  priority: item.value
                })}
                aria-pressed={issueForm.priority === item.value}
              >
                <span className="severity-option-icon">
                  {item.icon}
                </span>

                <span className="severity-option-text">
                  <strong>{item.value}</strong>
                  <small>{item.description}</small>
                </span>

                <span className="severity-check">
                  {issueForm.priority === item.value ? '✓' : ''}
                </span>
              </button>
            ))}
          </div>
        </div>

        {issueError && (
          <div className="raise-issue-error">
            ⚠️ {issueError}
          </div>
        )}

        <div className="raise-form-actions">
          <button
            type="button"
            className="raise-reset-button"
            onClick={() => {
              setIssueForm(EMPTY_EMPLOYEE_ISSUE);
              setIssueError('');
            }}
            disabled={submittingIssue}
          >
            Clear Form
          </button>

          <button
            type="submit"
            className="raise-submit-button"
            disabled={submittingIssue}
          >
            {submittingIssue ? 'Submitting...' : '⚑ Submit Issue'}
          </button>
        </div>

      </form>

      <aside className="raise-issue-sidebar">

        <div className="raise-help-card">
          <div className="raise-help-icon">💡</div>
          <h3>Before you submit</h3>
          <p>A few tips to help your team resolve your issue faster.</p>

          <div className="raise-help-item">
            <span>01</span>
            <div>
              <strong>Be specific</strong>
              <p>Describe exactly what went wrong.</p>
            </div>
          </div>

          <div className="raise-help-item">
            <span>02</span>
            <div>
              <strong>Select the right project</strong>
              <p>Connect your issue to the relevant project.</p>
            </div>
          </div>

          <div className="raise-help-item">
            <span>03</span>
            <div>
              <strong>Choose severity carefully</strong>
              <p>Help your team prioritize the issue.</p>
            </div>
          </div>
        </div>

        <div className="raise-security-card">
          <span>🔒</span>
          <div>
            <strong>Your report matters</strong>
            <p>
              Your submitted issue will be available to the relevant project team.
            </p>
          </div>
        </div>

      </aside>

    </div>
  </section>
)}

        {/* Employee's Issues */}
{activeSection === 'My Issues' && (
  <section className="my-issues-page">

    <div className="my-issues-heading">
      <div>
        <span className="employee-eyebrow">ISSUE TRACKER</span>
        <h1>My Issues</h1>
        <p>Track and manage issues reported by you or assigned to you.</p>
      </div>

      <div className="my-issues-count">
        <strong>{issues.length}</strong>
        <span>Total Issues</span>
      </div>
    </div>

    {issues.length === 0 ? (
      <div className="my-issues-empty">
        <div>◉</div>
        <h3>No issues found</h3>
        <p>You have not reported or received any issues yet.</p>
        <button
          type="button"
          onClick={() => setActiveSection('Raise Issue')}
        >
          + Raise an Issue
        </button>
      </div>
    ) : (
      <div className="my-issues-grid">
        {issues.map(issue => {
          const projectName =
            tasks.find(task =>
              Number(task.project_id) === Number(issue.project_id)
            )?.project_name || `Project ${issue.project_id}`;

          const linkedTask = issue.task_id
            ? tasks.find(task =>
                Number(task.id) === Number(issue.task_id)
              )?.title || `Task ${issue.task_id}`
            : 'No task linked';

          return (
            <article className="my-issue-card" key={issue.id}>
              <div className="my-issue-card-top">
                <span className="my-issue-id">
                  ISSUE #{issue.id}
                </span>

                <span className={`my-issue-severity ${(issue.priority || 'medium').toLowerCase()}`}>
                  {issue.priority || 'Medium'}
                </span>
              </div>

              <h3>{issue.title}</h3>

              <p className="my-issue-description">
                {issue.description || 'No description provided.'}
              </p>

              <div className="my-issue-status-row">
                <span className="my-issue-label">Current Status</span>
                <span className={`my-issue-status ${(issue.status || 'open').toLowerCase().replace(/\s+/g, '-')}`}>
                  {issue.status}
                </span>
              </div>

              <div className="my-issue-meta">
                <div>
                  <span>Project</span>
                  <strong>{projectName}</strong>
                </div>

                <div>
                  <span>Linked Task</span>
                  <strong>{linkedTask}</strong>
                </div>
              </div>

              <button
                type="button"
                className="my-issue-details-button"
                onClick={() => openIssueDetails(issue)}
              >
                View Details →
              </button>
            </article>
          );
        })}
      </div>
    )}
  </section>
)}



{activeSection === 'Profile' && (
  <section className="employee-profile-section">
    <div className="employee-profile-heading">
      <span className="employee-eyebrow">ACCOUNT SETTINGS</span>
      <h1>My Profile</h1>
      <p>Manage your personal information and account security.</p>
    </div>

    <div className="employee-profile-card">
      <div className="employee-profile-avatar">
        {(user.name || user.username || 'E').charAt(0).toUpperCase()}
      </div>
      <div>
        <h2>{user.name || user.username}</h2>
        <p>Employee Account</p>
      </div>
    </div>

    <div className="employee-profile-details">
      <h2>Personal Information</h2>
      <div>
        <span>Full Name</span>
        <strong>{user.name || 'Not available'}</strong>
      </div>
      <div>
        <span>Username</span>
        <strong>{user.username || 'Not available'}</strong>
      </div>
      <div>
        <span>Account Role</span>
        <strong>Employee</strong>
      </div>
    </div>

    <form className="employee-password-card" onSubmit={handleChangePassword}>
      <h2>Change Password</h2>
      <p>Update your password to keep your account secure.</p>

      <label>
        Current Password
        <input
          type="password"
          value={currentPassword}
          onChange={e => setCurrentPassword(e.target.value)}
          placeholder="Enter current password"
          required
        />
      </label>

      <label>
        New Password
        <input
          type="password"
          value={newPassword}
          onChange={e => setNewPassword(e.target.value)}
          placeholder="Enter new password"
          minLength={8}
          required
        />
      </label>

      <label>
        Confirm New Password
        <input
          type="password"
          value={confirmPassword}
          onChange={e => setConfirmPassword(e.target.value)}
          placeholder="Confirm new password"
          minLength={8}
          required
        />
      </label>

      {passwordError && <p className="employee-error">{passwordError}</p>}
      {passwordMessage && <p className="employee-success">{passwordMessage}</p>}

      <button type="submit" disabled={changingPassword}>
        {changingPassword ? 'Updating...' : 'Update Password'}
      </button>
    </form>
  </section>
)}


{selectedIssue && (
  <div className="issue-details-overlay" onClick={closeIssueDetails}>
    <div
      className="issue-details-modal"
      onClick={e => e.stopPropagation()}
    >
      <div className="issue-details-header">
        <div>
          <span className="eyebrow">ISSUE DETAILS</span>
          <h2>{selectedIssue.title}</h2>
        </div>

        <button
          type="button"
          className="project-modal-close"
          onClick={closeIssueDetails}
        >
          ×
        </button>
      </div>

      <div className="issue-details-info">
        <p>
          <strong>Description:</strong>{' '}
          {selectedIssue.description || 'No description'}
        </p>
        <p><strong>Status:</strong> {selectedIssue.status}</p>
        <p><strong>Severity:</strong> {selectedIssue.priority}</p>
        <p>
          <strong>Created:</strong>{' '}
          {new Date(selectedIssue.created_at).toLocaleString()}
        </p>
      </div>

      {loadingIssueDetails ? (
        <p>Loading issue details...</p>
      ) : (
        <>
          <section className="issue-comments-section">
            <h3>Comments ({issueComments.length})</h3>

            {issueComments.length === 0 ? (
              <p>No comments yet. Start the discussion.</p>
            ) : (
              issueComments.map(comment => (
                <div className="issue-comment" key={comment.id}>
                  <strong>{comment.username || 'User'}</strong>
                  <p>{comment.comment}</p>
                  <small>
                    {new Date(comment.created_at).toLocaleString()}
                  </small>
                </div>
              ))
            )}

            <form onSubmit={submitIssueComment}>
              <textarea
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                placeholder="Write your comment..."
                rows={3}
                maxLength={5000}
                required
              />

              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
              >
                {submittingComment ? 'Adding...' : 'Add Comment'}
              </button>
            </form>
          </section>

          <section className="issue-activity-section">
            <h3>Activity History ({issueActivities.length})</h3>

            {issueActivities.length === 0 ? (
              <p>No activity recorded yet.</p>
            ) : (
              issueActivities.map(activity => (
                <div className="issue-activity" key={activity.id}>
                  <strong>{activity.username || 'System'}</strong>
                  <p>{activity.description}</p>
                  <small>
                    {new Date(activity.created_at).toLocaleString()}
                  </small>
                </div>
              ))
            )}
          </section>
        </>
      )}
    </div>
  </div>
)}



<footer className="employee-footer">WorkBoard <span>·</span> Your work, organized.</footer>
      </main>
    </div>
  </div>
  );
}