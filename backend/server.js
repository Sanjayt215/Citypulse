const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3000;

// Data
const CATS = {
  infrastructure: { icon:'🚧', label:'Infrastructure', color:'#3b82f6' },
  utilities: { icon:'⚡', label:'Utilities', color:'#f59e0b' },
  sanitation: { icon:'🗑️', label:'Sanitation', color:'#22c55e' },
  parks: { icon:'🌳', label:'Parks & Green', color:'#10b981' },
  vandalism: { icon:'🎨', label:'Vandalism', color:'#ef4444' },
  safety: { icon:'🚨', label:'Safety', color:'#f97316' },
  other: { icon:'📌', label:'Other', color:'#8b5cf6' },
};

const STATUS_META = {
  open: { label:'Open', icon:'○' },
  in_progress: { label:'In Progress', icon:'◉' },
  under_review: { label:'Under Review', icon:'◎' },
  resolved: { label:'Resolved', icon:'✓' },
  closed: { label:'Closed', icon:'×' },
};

let uid = () => Math.random().toString(36).substr(2,8).toUpperCase();
let daysAgo = n => new Date(Date.now()-n*86400000).toISOString();
let hoursAgo = n => new Date(Date.now()-n*3600000).toISOString();

const USERS = [
  { id:'u1', email:'admin@citypulse.gov', password:'admin123', role:'admin', name:'Admin Portal', avatar:'AP', phone:'' },
  { id:'u2', email:'alice@citizen.com', password:'pass123', role:'citizen', name:'Alice Johnson', avatar:'AJ', phone:'555-0101' },
  { id:'u3', email:'bob@citizen.com', password:'pass123', role:'citizen', name:'Bob Martinez', avatar:'BM', phone:'555-0202' },
];

let complaints = [
  { id:'CP-'+uid(), title:'Large pothole on Oak Street', description:'Deep pothole near intersection with 5th Ave causing vehicle damage. Multiple vehicles have reported flat tires over the past week.', category:'infrastructure', location:{ address:'Oak Street & 5th Ave', district:'North' }, status:'in_progress', priority:'high', citizenId:'u2', citizenName:'Alice Johnson', reportedAt:daysAgo(5), updatedAt:daysAgo(2), statusHistory:[{status:'open',note:'Complaint submitted',author:'Alice Johnson',timestamp:daysAgo(5)},{status:'in_progress',note:'Repair crew dispatched to location',author:'Admin',timestamp:daysAgo(2)}], adminNote:'', mapX:30, mapY:25 },
  { id:'CP-'+uid(), title:'Broken streetlight — Maple Ave', description:'Street light has been out for 3 weeks, creating a safety hazard for pedestrians and vehicles at night.', category:'utilities', location:{ address:'Maple Ave, Block 200', district:'East' }, status:'open', priority:'medium', citizenId:'u2', citizenName:'Alice Johnson', reportedAt:daysAgo(21), updatedAt:daysAgo(21), statusHistory:[{status:'open',note:'Complaint submitted',author:'Alice Johnson',timestamp:daysAgo(21)}], adminNote:'', mapX:70, mapY:40 },
  { id:'CP-'+uid(), title:'Water main leak — River Road', description:'Water visibly bubbling through pavement near the bridge. Significant leak causing road erosion and wasting water.', category:'utilities', location:{ address:'River Road near Bridge St', district:'West' }, status:'under_review', priority:'critical', citizenId:'u3', citizenName:'Bob Martinez', reportedAt:daysAgo(1), updatedAt:hoursAgo(6), statusHistory:[{status:'open',note:'Emergency complaint submitted',author:'Bob Martinez',timestamp:daysAgo(1)},{status:'under_review',note:'Emergency team reviewing situation on-site',author:'Admin',timestamp:hoursAgo(6)}], adminNote:'Emergency crews dispatched', mapX:18, mapY:60 },
  { id:'CP-'+uid(), title:'Overflowing trash — Central Park', description:'Multiple bins near the east entrance are overflowing. Foul smell, attracting pests and affecting families.', category:'sanitation', location:{ address:'Central Park East Entrance', district:'Central' }, status:'resolved', priority:'medium', citizenId:'u3', citizenName:'Bob Martinez', reportedAt:daysAgo(10), updatedAt:daysAgo(1), statusHistory:[{status:'open',note:'Complaint submitted',author:'Bob Martinez',timestamp:daysAgo(10)},{status:'in_progress',note:'Sanitation team scheduled',author:'Admin',timestamp:daysAgo(3)},{status:'resolved',note:'Bins emptied, area thoroughly cleaned and sanitized',author:'Admin',timestamp:daysAgo(1)}], adminNote:'Resolved — schedule increased to 3x weekly', mapX:50, mapY:50 },
  { id:'CP-'+uid(), title:'Graffiti on community center', description:'Offensive graffiti on the south-facing wall of the main community center building. Highly visible from the street.', category:'vandalism', location:{ address:'Community Center, South Wall', district:'South' }, status:'open', priority:'low', citizenId:'u2', citizenName:'Alice Johnson', reportedAt:daysAgo(4), updatedAt:daysAgo(4), statusHistory:[{status:'open',note:'Complaint submitted',author:'Alice Johnson',timestamp:daysAgo(4)}], adminNote:'', mapX:55, mapY:78 },
];

// Auth
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  const user = USERS.find(u => u.email === email && u.password === password);
  if (user) {
    res.json({ success: true, user });
  } else {
    res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
});

// Get complaints
app.get('/api/complaints', (req, res) => {
  res.json(complaints);
});

// Submit complaint
app.post('/api/complaints', (req, res) => {
  const { title, description, category, location, priority } = req.body;
  const user = req.body.user; // Assume user is sent
  const newComplaint = {
    id: 'CP-' + uid(),
    title,
    description,
    category,
    location,
    status: 'open',
    priority,
    citizenId: user.id,
    citizenName: user.name,
    reportedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    statusHistory: [{ status: 'open', note: 'Complaint submitted', author: user.name, timestamp: new Date().toISOString() }],
    adminNote: '',
    mapX: Math.random() * 100,
    mapY: Math.random() * 100
  };
  complaints.push(newComplaint);
  res.json(newComplaint);
});

// Update status
app.put('/api/complaints/:id/status', (req, res) => {
  const { id } = req.params;
  const { status, note } = req.body;
  const complaint = complaints.find(c => c.id === id);
  if (complaint) {
    complaint.status = status;
    complaint.updatedAt = new Date().toISOString();
    complaint.statusHistory.push({ status, note, author: 'Admin', timestamp: new Date().toISOString() });
    res.json(complaint);
  } else {
    res.status(404).json({ message: 'Complaint not found' });
  }
});

// Delete complaint
app.delete('/api/complaints/:id', (req, res) => {
  const { id } = req.params;
  const idx = complaints.findIndex(c => c.id === id);
  if (idx !== -1) {
    complaints.splice(idx, 1);
    res.json({ message: 'Deleted' });
  } else {
    res.status(404).json({ message: 'Not found' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});