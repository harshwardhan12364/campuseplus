export const initialComplaints = [
  { id: 'CP-1048', title: 'Projector not displaying', description: 'The classroom projector in Room 204 is not displaying content and the screen remains blank.', category: 'IT / Equipment', department: 'IT Support', building: 'Main Academic Block', floor: 'Second Floor', room: '204', priority: 'High', status: 'In Progress', student: 'Aarav Shah', createdAt: '2026-12-06T09:30:00', assignedTo: 'R. Mehta', duplicateCount: 2 },
  { id: 'CP-1047', title: 'Continuous washroom leakage', description: 'Water is leaking continuously near the second-floor washroom sink and the floor is wet.', category: 'Plumbing', department: 'Plumbing Maintenance', building: 'Science Block', floor: 'Second Floor', room: 'W-204', priority: 'Critical', status: 'Pending', student: 'Meera Patel', createdAt: '2026-12-06T08:15:00', assignedTo: 'Unassigned', duplicateCount: 3 },
  { id: 'CP-1046', title: 'Flashing corridor lights', description: 'The corridor lights are flickering and sometimes lose power.', category: 'Electrical', department: 'Electrical Maintenance', building: 'Library', floor: 'First Floor', room: 'Corridor', priority: 'High', status: 'Pending', student: 'Kabir Singh', createdAt: '2026-12-05T16:20:00', assignedTo: 'Unassigned', duplicateCount: 1 },
  { id: 'CP-1045', title: 'Broken lecture hall door', description: 'The door handle is broken and the lecture hall door does not close properly.', category: 'Furniture', department: 'General Maintenance', building: 'Main Academic Block', floor: 'First Floor', room: '101', priority: 'Medium', status: 'Resolved', student: 'Ananya Rao', createdAt: '2026-12-04T11:10:00', resolvedAt: '2026-12-05T10:10:00', assignedTo: 'S. Kumar', duplicateCount: 1 },
  { id: 'CP-1044', title: 'No water in boys washroom', description: 'No water is available from the washroom taps on the third floor.', category: 'Plumbing', department: 'Plumbing Maintenance', building: 'Hostel A', floor: 'Third Floor', room: 'W-302', priority: 'High', status: 'Resolved', student: 'Vihan Das', createdAt: '2026-12-03T13:40:00', resolvedAt: '2026-12-04T11:40:00', assignedTo: 'R. Mehta', duplicateCount: 2 },
  { id: 'CP-1043', title: 'Loose laboratory socket', description: 'A loose power socket is sparking near the lab bench.', category: 'Electrical', department: 'Electrical Maintenance', building: 'Science Block', floor: 'Ground Floor', room: 'Lab 3', priority: 'Critical', status: 'In Progress', student: 'Nisha Iyer', createdAt: '2026-12-05T14:05:00', assignedTo: 'S. Kumar', duplicateCount: 1 },
]

export const staff = [
  { name: 'R. Mehta', department: 'Plumbing Maintenance', load: 2 },
  { name: 'S. Kumar', department: 'Electrical Maintenance', load: 1 },
  { name: 'A. Khan', department: 'IT Support', load: 1 },
  { name: 'P. Joshi', department: 'General Maintenance', load: 0 },
]
