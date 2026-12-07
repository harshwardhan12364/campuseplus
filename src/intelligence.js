export const classifyComplaint = (description = '') => {
  const text = description.toLowerCase()
  const rules = [
    { category: 'Electrical', department: 'Electrical Maintenance', keywords: ['electric', 'wire', 'shock', 'power', 'socket', 'light', 'fan', 'switch'], priority: 'High', action: 'Inspect the electrical issue immediately.', reason: 'Electrical concerns can create safety and fire risks.' },
    { category: 'Plumbing', department: 'Plumbing Maintenance', keywords: ['water', 'leak', 'pipe', 'tap', 'washroom', 'toilet', 'drain', 'flood'], priority: 'High', action: 'Inspect the water leakage or blockage.', reason: 'The description indicates a water or plumbing issue.' },
    { category: 'Safety', department: 'Campus Safety', keywords: ['fire', 'broken glass', 'unsafe', 'injury', 'gas', 'smoke', 'hazard'], priority: 'Critical', action: 'Respond urgently and isolate the affected area.', reason: 'The complaint describes a potential safety risk.' },
    { category: 'IT / Equipment', department: 'IT Support', keywords: ['projector', 'computer', 'wifi', 'internet', 'screen', 'laptop', 'display', 'printer'], priority: 'Medium', action: 'Diagnose and repair the affected equipment.', reason: 'The complaint concerns campus equipment or connectivity.' },
    { category: 'Furniture', department: 'General Maintenance', keywords: ['chair', 'table', 'desk', 'door', 'window', 'bench', 'fan'], priority: 'Low', action: 'Inspect and repair the damaged furniture or fixture.', reason: 'The complaint describes a general facility issue.' },
  ]

  const matches = rules.filter((rule) => rule.keywords.some((word) => text.includes(word)))
  const result = matches.sort((a, b) => {
    const rank = { Critical: 4, High: 3, Medium: 2, Low: 1 }
    return rank[b.priority] - rank[a.priority]
  })[0]

  return result || {
    category: 'General',
    department: 'General Maintenance',
    priority: 'Medium',
    action: 'Inspect the location and determine the required maintenance action.',
    reason: 'No specific safety, equipment, or infrastructure keyword was detected.',
  }
}

const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((word) => word.length > 2)

export const findSimilarComplaints = (newComplaint, existingComplaints) => {
  const words = new Set(normalize(newComplaint.description))
  return existingComplaints.filter((complaint) => {
    if (complaint.status === 'Resolved') return false
    const sharedLocation = complaint.building === newComplaint.building && complaint.room === newComplaint.room
    const complaintWords = normalize(complaint.description)
    const overlap = complaintWords.filter((word) => words.has(word)).length
    const similarity = overlap / Math.max(Math.max(words.size, complaintWords.length), 1)
    return (sharedLocation && similarity >= 0.12) || similarity >= 0.55
  })
}

export const calculateFixRisk = (complaints, now = new Date()) => {
  const openComplaints = complaints.filter((complaint) => complaint.status !== 'Resolved')
  const recurring = findRecurringIssues(complaints)

  const priorityScore = openComplaints.reduce((score, complaint) => {
    const priorityPoints = { Critical: 28, High: 20, Medium: 12, Low: 5 }
    return score + (priorityPoints[complaint.priority] || 8)
  }, 0)

  const ageScore = openComplaints.reduce((score, complaint) => {
    const ageDays = Math.max(0, (now - new Date(complaint.createdAt)) / 86400000)
    return score + Math.min(18, Math.floor(ageDays / 2) * 2)
  }, 0)

  const recurrenceScore = Math.min(30, recurring.reduce((score, issue) => score + issue.count * 5, 0))
  const locationCount = new Set(openComplaints.map((complaint) => `${complaint.building}|${complaint.room}`)).size
  const concentrationScore = openComplaints.length ? Math.min(16, locationCount ? openComplaints.length / locationCount * 4 : 0) : 0

  const score = Math.min(100, Math.round(priorityScore * 0.55 + ageScore * 0.25 + recurrenceScore * 0.15 + concentrationScore * 0.05))
  const label = score >= 75 ? 'Critical' : score >= 50 ? 'High' : score >= 30 ? 'Moderate' : 'Stable'
  const reasons = [
    openComplaints.filter((complaint) => ['Critical', 'High'].includes(complaint.priority)).length > 0
      ? 'active high or critical priorities'
      : 'no active high-priority work',
    recurring.length > 0 ? `${recurring.length} recurring location pattern(s)` : 'no confirmed recurrence pattern',
    ageScore > 0 ? 'time pending has increased risk' : 'recently reported work',
  ]

  return { score, label, reasons }
}

export const findRecurringIssues = (complaints) => {
  const groups = new Map()
  complaints.forEach((complaint) => {
    const key = `${complaint.building}|${complaint.room}|${complaint.category}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(complaint)
  })

  return [...groups.entries()].map(([key, items]) => {
    const [building, room, category] = key.split('|')
    return {
      building,
      room,
      category,
      count: items.length,
      latestStatus: items[0]?.status || 'Pending',
      recommendation: `${building}, ${room} has ${items.length} ${category.toLowerCase()} complaints. Inspect the location and underlying recurring cause.`,
    }
  }).filter((item) => item.count >= 2).sort((a, b) => b.count - a.count)
}
