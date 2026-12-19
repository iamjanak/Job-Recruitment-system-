import { api } from './client'

const d = (p) => p.then((r) => r.data)

export const auth = {
  login: (body) => d(api.post('/auth/login/', body)),
  googleLogin: (credential) => d(api.post('/auth/google/', { credential })),
  register: (body) => d(api.post('/auth/register/', body)),
  logout: () => d(api.post('/auth/logout/')),
  me: () => d(api.get('/auth/me/')),
  updateMe: (body) => d(api.patch('/auth/me/', body)),
  changePassword: (body) => d(api.post('/auth/change-password/', body)),
  requestReset: (body) => d(api.post('/auth/password-reset/', body)),
  confirmReset: (body) => d(api.post('/auth/password-reset/confirm/', body)),
}

export const jobs = {
  list: (params) => d(api.get('/jobs/', { params })),
  publicStats: () => d(api.get('/stats/public/')),
  detail: (slug) => d(api.get(`/jobs/${slug}/`)),
  save: (slug) => d(api.post(`/jobs/${slug}/save/`)),
  unsave: (slug) => d(api.delete(`/jobs/${slug}/save/`)),
  saved: (params) => d(api.get('/jobs/saved/', { params })),
  apply: (slug, body) => d(api.post(`/jobs/${slug}/apply/`, body)),
  categories: () => d(api.get('/categories/')),
  employer: (slug) => d(api.get(`/employers/${slug}/`)),
}

export const profile = {
  get: () => d(api.get('/profile/')),
  update: (body) => d(api.patch('/profile/', body)),
  addEducation: (body) => d(api.post('/profile/education/', body)),
  updateEducation: (id, body) => d(api.patch(`/profile/education/${id}/`, body)),
  deleteEducation: (id) => d(api.delete(`/profile/education/${id}/`)),
  addExperience: (body) => d(api.post('/profile/experience/', body)),
  updateExperience: (id, body) => d(api.patch(`/profile/experience/${id}/`, body)),
  deleteExperience: (id) => d(api.delete(`/profile/experience/${id}/`)),
  uploadResume: (file, onUploadProgress) => {
    const fd = new FormData()
    fd.append('file', file)
    return d(api.post('/profile/resumes/', fd, { onUploadProgress }))
  },
  deleteResume: (id) => d(api.delete(`/profile/resumes/${id}/`)),
  defaultResume: (id) => d(api.post(`/profile/resumes/${id}/make-default/`)),
  skills: (q) => d(api.get('/skills/', { params: { q } })),
}

export const applications = {
  list: (params) => d(api.get('/applications/', { params })),
  detail: (id) => d(api.get(`/applications/${id}/`)),
  withdraw: (id, reason) => d(api.post(`/applications/${id}/withdraw/`, { reason })),
}

export const recruiter = {
  employer: () => d(api.get('/employer/')),
  createEmployer: (body) => d(api.post('/employer/', body)),
  updateEmployer: (body) => d(api.patch('/employer/', body)),
  jobs: (params) => d(api.get('/recruiter/jobs/', { params })),
  job: (id) => d(api.get(`/recruiter/jobs/${id}/`)),
  createJob: (body) => d(api.post('/recruiter/jobs/', body)),
  updateJob: (id, body) => d(api.patch(`/recruiter/jobs/${id}/`, body)),
  deleteJob: (id) => d(api.delete(`/recruiter/jobs/${id}/`)),
  publishJob: (id) => d(api.post(`/recruiter/jobs/${id}/publish/`)),
  closeJob: (id) => d(api.post(`/recruiter/jobs/${id}/close/`)),
  duplicateJob: (id) => d(api.post(`/recruiter/jobs/${id}/duplicate/`)),
  pipeline: (id, params) => d(api.get(`/recruiter/jobs/${id}/pipeline/`, { params })),
  shortlist: (id, limit = 'all') => d(api.get(`/recruiter/jobs/${id}/shortlist/`, { params: { limit } })),
  applications: (params) => d(api.get('/recruiter/applications/', { params })),
  application: (id) => d(api.get(`/recruiter/applications/${id}/`)),
  saveNotes: (id, recruiter_notes) => d(api.patch(`/recruiter/applications/${id}/`, { recruiter_notes })),
  move: (id, body) => d(api.post(`/recruiter/applications/${id}/status/`, body)),
  bulkMove: (body) => d(api.post('/recruiter/applications/bulk-status/', body)),
}

export const dashboard = {
  seeker: () => d(api.get('/dashboard/seeker/')),
  recruiter: () => d(api.get('/dashboard/recruiter/')),
}

export const messages = {
  conversations: () => d(api.get('/conversations/')),
  thread: (id, after) => d(api.get(`/conversations/${id}/messages/`, { params: after ? { after } : {} })),
  send: (id, body) => d(api.post(`/conversations/${id}/messages/`, { body })),
  forApplication: (appId) => d(api.get(`/conversations/by-application/${appId}/`)),
}

export const notifications = {
  list: (params) => d(api.get('/notifications/', { params })),
  counts: () => d(api.get('/notifications/unread-count/')),
  read: (id) => d(api.post(`/notifications/${id}/read/`)),
  readAll: () => d(api.post('/notifications/read-all/')),
  streamTicket: () => d(api.post('/stream/ticket/')),
}

export const reports = { create: (body) => d(api.post('/reports/', body)) }

export const admin = {
  stats: () => d(api.get('/admin/stats/')),
  users: (params) => d(api.get('/admin/users/', { params })),
  suspend: (id, reason) => d(api.post(`/admin/users/${id}/suspend/`, { reason })),
  reactivate: (id) => d(api.post(`/admin/users/${id}/reactivate/`)),
  employers: (params) => d(api.get('/admin/employers/', { params })),
  verify: (id, note) => d(api.post(`/admin/employers/${id}/verify/`, { note })),
  reject: (id, note) => d(api.post(`/admin/employers/${id}/reject/`, { note })),
  jobs: (params) => d(api.get('/admin/jobs/', { params })),
  hide: (id, reason) => d(api.post(`/admin/jobs/${id}/hide/`, { reason })),
  unhide: (id) => d(api.post(`/admin/jobs/${id}/unhide/`)),
  reports: (params) => d(api.get('/admin/reports/', { params })),
  resolve: (id, note) => d(api.post(`/admin/reports/${id}/resolve/`, { note })),
  dismiss: (id, note) => d(api.post(`/admin/reports/${id}/dismiss/`, { note })),
  audit: (params) => d(api.get('/admin/audit-logs/', { params })),
  categories: () => d(api.get('/admin/categories/')),
  addCategory: (body) => d(api.post('/admin/categories/', body)),
}

export const matching = {
  recommended: () => d(api.get('/jobs/recommended/')),
}

export const interviews = {
  list: (params) => d(api.get('/interviews/', { params })),
  detail: (id) => d(api.get(`/interviews/${id}/`)),
  schedule: (applicationId, body) => d(api.post(`/recruiter/applications/${applicationId}/interviews/`, body)),
  update: (id, body) => d(api.patch(`/interviews/${id}/`, body)),
  join: (id) => d(api.post(`/interviews/${id}/join/`)),
  signals: (id, after) => d(api.get(`/interviews/${id}/signals/`, { params: { after } })),
  signal: (id, kind, payload = {}) => d(api.post(`/interviews/${id}/signals/`, { kind, payload })),
}

export const cvBuilder = {
  get: () => d(api.get('/profile/cv-builder/')),
  save: (body) => d(api.put('/profile/cv-builder/', body)),
  pdf: () => api.post('/profile/cv-builder/pdf/', {}, { responseType: 'blob' }).then((r) => r.data),
  saveAsCv: () => d(api.post('/profile/cv-builder/pdf/', { save: true })),
}

export const analytics = {
  recruiter: (params) => d(api.get('/recruiter/analytics/', { params })),
  admin: (params) => d(api.get('/admin/analytics/', { params })),
}

export const pipelineApi = {
  central: (params) => d(api.get('/recruiter/pipeline/', { params })),
}

export const adminApplications = {
  list: (params) => d(api.get('/admin/applications/', { params })),
  detail: (id) => d(api.get(`/admin/applications/${id}/`)),
}
