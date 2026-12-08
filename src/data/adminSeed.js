// FICTIONAL DEMO DATA for local mode. None of these people, messages or posts are real.
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString()
const hoursAhead = (h) => new Date(Date.now() + h * 3600 * 1000).toISOString()

export function buildAdminSeed() {
  const admins = [
    { id: 'adm1', name: 'Demo Admin', email: 'demo@ashakiran.local', role: 'super_admin', twoFactor: true, status: 'active', lastActive: hoursAgo(0) },
    { id: 'adm2', name: 'Priya T.', email: 'priya@example.com', role: 'super_admin', twoFactor: true, status: 'active', lastActive: hoursAgo(1) },
    { id: 'adm3', name: 'Arjun V.', email: 'arjun@example.com', role: 'publisher', twoFactor: true, status: 'active', lastActive: hoursAgo(3) },
    { id: 'adm4', name: 'Divya N.', email: 'divya@example.com', role: 'agent', twoFactor: false, status: 'invited', lastActive: null },
  ]

  const e = (id, ref, name, mobile, email, district, purpose, subject, message, h, status, assignedTo = '', priority = 'normal', attachmentName = '', notes = []) => ({
    id, ref, name, mobile, email, district, purpose, subject, message, createdAt: hoursAgo(h), updatedAt: hoursAgo(Math.max(0, h - 1)),
    status, assignedTo, priority, attachmentName, notes, activity: [{ at: hoursAgo(h), text: 'Received via website' }],
  })

  const enquiries = [
    e('q1', 'VAK-2026-04812', 'Lakshmi P.', '+91 98480 12345', 'lakshmi.p@example.com', 'NTR', 'Public Grievance', 'Street lights not working in colony',
      'For the past three weeks the street lights on our lane have not been working. It is very dark after 7 PM and elderly residents and children find it unsafe to walk. We have informed the local office twice. Kindly help us get this resolved.',
      2, 'new', '', 'high', 'street-photo.jpg'),
    e('q2', 'VAK-2026-04790', 'Ravi Teja K.', '+91 99630 22110', 'ravi.k@example.com', 'Guntur', 'Event Invitation', 'Invitation — school annual day',
      'On behalf of the school committee we warmly invite you to our annual day celebration next month. The children have prepared cultural programmes and would be honoured by your presence.',
      20, 'pending', 'adm3', 'normal', 'invitation-letter.pdf'),
    e('q3', 'VAK-2026-04771', 'Suresh Babu M.', '+91 90000 44321', '', 'Eluru', 'Social Service Request', 'Support for medical camp',
      'We are organising a free health check-up camp for senior citizens and need help with volunteers and basic medicines.',
      52, 'in_progress', 'adm3', 'normal', '', [{ id: 'n1', author: 'Arjun V.', text: 'Spoke to the organiser. Sharing a volunteer list on Friday.', at: hoursAgo(30) }]),
    e('q4', 'VAK-2026-04755', 'Divya S.', '+91 97010 55678', 'divya.s@example.com', 'Krishna', 'Public Grievance', 'Drinking water supply irregular',
      'Water supply comes only once in four days in our street. Many families depend on tankers. Please help.',
      90, 'pending', '', 'high'),
    e('q5', 'VAK-2026-04731', 'Anitha R.', '+91 93470 11223', 'anitha.r@example.com', 'Guntur', 'Media Enquiry', 'Interview request for weekly show',
      'I am a producer with a regional channel and would like to request a short interview for our weekly community programme.',
      110, 'resolved', 'adm2'),
    e('q6', 'VAK-2026-04718', 'Mohammed Irfan', '+91 91000 77889', '', 'Krishna', 'Suggestion', 'Suggestion on youth sports programme',
      'A small suggestion: weekend sports coaching for school children in the municipal ground would keep them active and away from screens.',
      130, 'pending', ''),
    e('q7', 'VAK-2026-04702', 'Kavya M.', '+91 96660 33445', 'kavya.m@example.com', 'NTR', 'General Enquiry', 'Volunteering opportunities',
      'I am a college student and would like to volunteer for community programmes. How can I join?',
      160, 'resolved', 'adm2'),
    e('q8', 'VAK-2026-04688', 'Ramesh G.', '+91 94400 99887', '', 'West Godavari', 'Public Grievance', 'Drainage overflow near market',
      'The drainage near the vegetable market overflows every time it rains, making the area unhygienic.',
      200, 'in_progress', 'adm2', 'high'),
    e('q9', 'VAK-2026-04650', 'Sravani P.', '+91 95500 12121', 'sravani@example.com', 'Bapatla', 'Event Invitation', 'Invitation to women\'s day programme',
      'Our self-help group federation is holding a programme and would be glad to invite you.',
      320, 'archived', ''),
  ]

  const socialAccounts = [
    { id: 'instagram', platform: 'instagram', accountName: '', handle: '', url: '', status: 'connected' },
    { id: 'facebook', platform: 'facebook', accountName: '', handle: '', url: '', status: 'connected' },
    { id: 'x', platform: 'x', accountName: '', handle: '', url: '', status: 'connected' },
    { id: 'linkedin', platform: 'linkedin', accountName: '', handle: '', url: '', status: 'expired' },
    { id: 'youtube', platform: 'youtube', accountName: '', handle: '', url: '', status: 'not_connected' },
    { id: 'whatsappChannel', platform: 'whatsappChannel', accountName: '', handle: '', url: '', status: 'connected' },
  ]

  const r = (status, h, message = '') => ({ status, at: hoursAgo(h), message })
  const socialPosts = [
    { id: 'p1', caption: 'Thank you to every family who joined the Community Interaction Meet. Your questions, concerns and ideas guide our work. #Community #PublicConnect', mediaUrl: '', mediaTone: 'person', platforms: ['instagram', 'facebook', 'x', 'website'], custom: {}, status: 'published', createdBy: 'Priya T.', createdAt: hoursAgo(5), scheduledAt: null, sentAt: hoursAgo(5),
      results: { instagram: r('published', 5), facebook: r('published', 5), x: r('published', 5), website: r('published', 5) } },
    { id: 'p2', caption: 'Join us on 14 December for a Community Interaction Meet. Your questions and ideas are welcome. #Community', mediaUrl: '', mediaTone: 'scene', platforms: ['facebook', 'linkedin', 'x'], custom: {}, status: 'partial', createdBy: 'Arjun V.', createdAt: hoursAgo(26), scheduledAt: null, sentAt: hoursAgo(26),
      results: { facebook: r('published', 26), x: r('published', 26), linkedin: r('failed', 26, 'Account authorisation expired. Reconnect LinkedIn, then retry. Nothing was posted.') } },
    { id: 'p3', caption: 'Weekly message from the office. Watch the full video on the official channel.', mediaUrl: '', mediaTone: 'warm scene', platforms: ['facebook', 'whatsappChannel'], custom: {}, status: 'scheduled', createdBy: 'Priya T.', createdAt: hoursAgo(10), scheduledAt: hoursAhead(70), sentAt: null, results: {} },
    { id: 'p4', caption: 'Volunteers and residents joined a morning clean-up drive at Riverside Park. Thank you all!', mediaUrl: '', mediaTone: 'slate scene', platforms: ['instagram', 'facebook', 'whatsappChannel'], custom: {}, status: 'awaiting_approval', createdBy: 'Arjun V.', createdAt: hoursAgo(3), scheduledAt: null, sentAt: hoursAgo(3),
      results: { instagram: r('published', 3), facebook: r('published', 3), whatsappChannel: r('awaiting_approval', 3, 'Waiting for a Super Admin to approve.') } },
    { id: 'p5', caption: 'Draft: Youth Dialogue Session on 5 January — details to follow.', mediaUrl: '', mediaTone: 'rose person', platforms: ['instagram'], custom: {}, status: 'draft', createdBy: 'Divya N.', createdAt: hoursAgo(1), scheduledAt: null, sentAt: null, results: {} },
  ]

  return { admins, enquiries, socialAccounts, socialPosts }
}
