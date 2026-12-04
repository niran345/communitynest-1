// Screen definitions for the schema-driven modules.
import { api } from './api';
import { ResourceDef } from '../components/ResourcePage';
import { Badge, Button, confirmDialog, PlateTag } from '../components/ui';
import { addDays, date, dateTime, localDateTime, money, title, today } from './format';
import { ChecklistEditor } from '../components/Checklist';

const admin = (s: { isAdmin: boolean }) => s.isAdmin;
const anyone = () => true;
const ownerOrStaff = (s: any, r: any) => s.isStaff || r.ownerUserId === s.user?.id;

export const units: ResourceDef = {
  key: 'units', title: 'Units', subtitle: 'Homes, condos, apartments and lots', icon: 'building', path: '/api/units', sort: 'number,asc',
  canCreate: admin, canEdit: (s) => s.isAdmin, createLabel: 'Add unit',
  columns: [
    { key: 'number', label: 'Unit', render: (r) => <span className="strong">{r.building ? r.building + ' · ' : ''}{r.number}</span> },
    { key: 'unitType', label: 'Type', type: 'badge' },
    { key: 'occupancy', label: 'Occupancy', type: 'badge' },
    { key: 'bedrooms', label: 'Beds', num: true },
    { key: 'ownerUserId', label: 'Landlord / owner', type: 'user', staffOnly: true },
    { key: 'shortStay', label: 'Short stay', type: 'bool' },
  ],
  fields: [
    { key: 'building', label: 'Building / street' }, { key: 'number', label: 'Unit number', required: true },
    { key: 'unitType', label: 'Type', type: 'select', options: ['SINGLE_FAMILY', 'TOWNHOME', 'CONDO', 'APARTMENT', 'LOT'] },
    { key: 'occupancy', label: 'Occupancy', type: 'select', options: ['OWNER_OCCUPIED', 'RENTED', 'VACANT'] },
    { key: 'bedrooms', label: 'Bedrooms', type: 'number' }, { key: 'squareFeet', label: 'Square feet', type: 'number' },
    { key: 'monthlyDuesCents', label: 'Monthly dues override', type: 'money', hint: 'blank = community default' },
    { key: 'voteWeight', label: 'Vote weight', type: 'number', hint: 'e.g. % interest' },
    { key: 'ownerUserId', label: 'Landlord / investor owner', type: 'user', hint: 'receives owner statements' },
    { key: 'shortStay', label: 'Short-stay unit', type: 'check', placeholder: 'Rented by the night (guest suite / vacation unit)' },
    { key: 'nightlyRateCents', label: 'Nightly rate', type: 'money', show: (f) => f.shortStay },
    { key: 'cleaningFeeCents', label: 'Cleaning fee', type: 'money', show: (f) => f.shortStay },
    { key: 'maxGuests', label: 'Max guests', type: 'number', show: (f) => f.shortStay },
    { key: 'lodgingTaxBps', label: 'Lodging tax %', type: 'percent', show: (f) => f.shortStay },
    { key: 'notes', label: 'Notes', type: 'textarea' },
  ],
  defaults: () => ({ unitType: 'CONDO', occupancy: 'OWNER_OCCUPIED', voteWeight: 1 }),
};

export const leases: ResourceDef = {
  key: 'leases', title: 'Leases', subtitle: 'Lease terms, renewals and e-signatures', icon: 'key', path: '/api/leases',
  canCreate: admin, createLabel: 'New lease', statusKey: 'status', statusOptions: ['ACTIVE', 'NOTICE_GIVEN', 'DRAFT', 'RENEWED', 'ENDED'],
  columns: [
    { key: 'unitId', label: 'Unit', type: 'unit' },
    { key: 'tenantNames', label: 'Tenants', render: (r) => <span className="strong">{r.tenantNames || '—'}</span> },
    { key: 'startDate', label: 'Start', type: 'date' },
    { key: 'endDate', label: 'End', render: (r) => <span>{date(r.endDate)}{r.endDate && r.status === 'ACTIVE' && daysUntil(r.endDate) <= 60 && <span className="badge tone-amber" style={{ marginLeft: 6 }}>{daysUntil(r.endDate)}d left</span>}</span> },
    { key: 'rentCents', label: 'Rent', type: 'money' },
    { key: 'status', label: 'Status', type: 'badge' },
    { key: 'signatureStatus', label: 'E-sign', type: 'badge' },
  ],
  fields: [
    { key: 'unitId', label: 'Unit', type: 'unit', required: true }, { key: 'tenantUserId', label: 'Primary tenant (app account)', type: 'user' },
    { key: 'tenantNames', label: 'All tenants on lease', full: true },
    { key: 'startDate', label: 'Start date', type: 'date', required: true }, { key: 'endDate', label: 'End date', type: 'date', hint: 'blank = month-to-month' },
    { key: 'rentCents', label: 'Monthly rent', type: 'money', required: true }, { key: 'depositCents', label: 'Security deposit', type: 'money' },
    { key: 'rentDueDay', label: 'Rent due day', type: 'number' }, { key: 'graceDays', label: 'Grace days', type: 'number' },
    { key: 'lateFeeCents', label: 'Late fee', type: 'money' }, { key: 'status', label: 'Status', type: 'select', options: ['DRAFT', 'ACTIVE', 'NOTICE_GIVEN', 'ENDED', 'RENEWED'] },
    { key: 'autoRenew', label: 'Auto-renew', type: 'check', placeholder: 'Renew automatically at the end of the term' },
    { key: 'renewalTermMonths', label: 'Renewal term (months)', type: 'number' }, { key: 'renewalIncreaseBps', label: 'Renewal increase %', type: 'percent' },
    { key: 'renewalNoticeDays', label: 'Remind days before end', type: 'number' },
    { key: 'documentKey', label: 'Lease PDF', type: 'file' }, { key: 'terms', label: 'Special terms', type: 'textarea' },
  ],
  defaults: () => ({ startDate: today(), endDate: addDays(today(), 364), rentDueDay: 1, graceDays: 5, lateFeeCents: 5000, status: 'DRAFT', renewalTermMonths: 12, renewalNoticeDays: 60 }),
  rowActions: (r, { reload, toast, session }) => session.isAdmin && <>
    {r.status === 'DRAFT' && <Button size="sm" kind="primary" onClick={() => act(`/api/leases/${r.id}/activate`, 'Lease activated – rent billing and move-in checklist created', reload, toast)}>Activate</Button>}
    {['ACTIVE', 'NOTICE_GIVEN'].includes(r.status) && r.endDate && <Button size="sm" onClick={() => act(`/api/leases/${r.id}/renew`, 'Renewal drafted', reload, toast, { months: r.renewalTermMonths || 12 })}>Renew</Button>}
    {r.signatureStatus !== 'SIGNED' && <Button size="sm" icon="send" onClick={() => act(`/api/leases/${r.id}/send-for-signature`, 'Sent for e-signature', reload, toast)}>E-sign</Button>}
    {r.status === 'ACTIVE' && <Button size="sm" kind="ghost" onClick={async () => { const d = prompt('Move-out date (YYYY-MM-DD)', addDays(today(), 30)); if (d) act(`/api/leases/${r.id}/notice?moveOutDate=${d}`, 'Notice recorded – move-out checklist created', reload, toast); }}>Notice</Button>}
  </>,
};

export const applications: ResourceDef = {
  key: 'applications', title: 'Applications', subtitle: 'Rental applications and tenant screening', icon: 'clipboard', path: '/api/applications',
  canCreate: anyone, canEdit: ownerOrStaff, createLabel: 'New application', statusKey: 'decision', statusOptions: ['PENDING', 'APPROVED', 'DECLINED', 'WAITLIST'],
  columns: [
    { key: 'applicantName', label: 'Applicant', render: (r) => <div><div className="strong">{r.applicantName}</div><div className="small muted">{r.email}</div></div> },
    { key: 'unitId', label: 'Unit', type: 'unit' }, { key: 'desiredMoveIn', label: 'Move-in', type: 'date' },
    { key: 'monthlyIncomeCents', label: 'Income / mo', type: 'money' },
    { key: 'screeningStatus', label: 'Screening', render: (r) => <span><Badge value={r.screeningStatus} />{r.screeningScore ? <span className="strong" style={{ marginLeft: 6 }}>{r.screeningScore}</span> : null}</span> },
    { key: 'decision', label: 'Decision', type: 'badge' },
  ],
  fields: [
    { key: 'applicantName', label: 'Full name', required: true }, { key: 'email', label: 'Email', type: 'email', required: true },
    { key: 'phone', label: 'Phone', type: 'tel' }, { key: 'unitId', label: 'Unit applying for', type: 'unit' },
    { key: 'desiredMoveIn', label: 'Desired move-in', type: 'date' }, { key: 'monthlyIncomeCents', label: 'Monthly income', type: 'money' },
    { key: 'employer', label: 'Employer' }, { key: 'occupants', label: 'Occupants', type: 'number' },
    { key: 'currentAddress', label: 'Current address', full: true }, { key: 'pets', label: 'Pets', type: 'check', placeholder: 'Has pets' },
    { key: 'references', label: 'References', type: 'textarea' },
    { key: 'screeningConsent', label: 'Screening consent', type: 'check', placeholder: 'I authorize a credit, criminal and eviction background check (FCRA)', full: true },
  ],
  rowActions: (r, { reload, toast, session }) => session.isAdmin && <>
    {r.screeningStatus === 'NOT_STARTED' && <Button size="sm" icon="shield" onClick={() => act(`/api/applications/${r.id}/screen?provider=SmartMove`, 'Screening requested', reload, toast)}>Screen</Button>}
    {r.decision === 'PENDING' && <><Button size="sm" kind="success" onClick={() => act(`/api/applications/${r.id}/decision?decision=APPROVED`, 'Approved', reload, toast)}>Approve</Button>
      <Button size="sm" kind="danger" onClick={() => act(`/api/applications/${r.id}/decision?decision=DECLINED`, 'Declined', reload, toast)}>Decline</Button></>}
  </>,
};

export const checklists: ResourceDef = {
  key: 'move-checklists', title: 'Move-in / move-out', subtitle: 'Checklists for keys, deposits, meters and walkthroughs', icon: 'clipboard', path: '/api/move-checklists',
  createLabel: 'New checklist',
  columns: [
    { key: 'unitId', label: 'Unit', type: 'unit' }, { key: 'type', label: 'Type', type: 'badge' }, { key: 'scheduledDate', label: 'Date', type: 'date' },
    { key: 'itemsJson', label: 'Progress', render: (r) => { const it = parseItems(r.itemsJson); const d = it.filter((x) => x.done).length; return <span className="strong">{d}/{it.length} done</span>; } },
    { key: 'completedAt', label: 'Completed', type: 'datetime' },
  ],
  fields: [
    { key: 'unitId', label: 'Unit', type: 'unit', required: true }, { key: 'type', label: 'Type', type: 'select', options: ['MOVE_IN', 'MOVE_OUT'] },
    { key: 'scheduledDate', label: 'Date', type: 'date' }, { key: 'tenantSignature', label: 'Tenant signature (typed name)' },
    { key: 'staffSignature', label: 'Staff signature (typed name)' }, { key: 'notes', label: 'Notes', type: 'textarea' },
  ],
  defaults: () => ({ type: 'MOVE_IN', scheduledDate: today(), itemsJson: JSON.stringify(['Lease signed', 'Deposit received', 'Keys / fobs handed over', 'Inspection with photos', 'Meter readings', 'Vehicles registered'].map((label) => ({ label, done: false }))) }),
  detail: (r, { reload, session }) => <ChecklistEditor row={r} path="/api/move-checklists" editable={session.isStaff} onSaved={reload} />,
};

export const inspections: ResourceDef = {
  key: 'inspections', title: 'Inspections', subtitle: 'Move-in, move-out, routine and compliance inspections', icon: 'eye', path: '/api/inspections',
  createLabel: 'Schedule inspection', statusKey: 'status', statusOptions: ['SCHEDULED', 'COMPLETED', 'FOLLOW_UP'],
  columns: [
    { key: 'unitId', label: 'Unit', type: 'unit' }, { key: 'type', label: 'Type', type: 'badge' }, { key: 'inspectionDate', label: 'Date', type: 'date' },
    { key: 'inspectorName', label: 'Inspector' }, { key: 'overallCondition', label: 'Condition', type: 'badge' }, { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'unitId', label: 'Unit', type: 'unit', required: true }, { key: 'type', label: 'Type', type: 'select', options: ['MOVE_IN', 'MOVE_OUT', 'ROUTINE', 'COMPLIANCE', 'SAFETY', 'ARCHITECTURAL'] },
    { key: 'inspectionDate', label: 'Date', type: 'date' }, { key: 'inspectorName', label: 'Inspector' },
    { key: 'overallCondition', label: 'Overall condition', type: 'select', options: ['EXCELLENT', 'GOOD', 'FAIR', 'POOR'] },
    { key: 'status', label: 'Status', type: 'select', options: ['SCHEDULED', 'COMPLETED', 'FOLLOW_UP'] },
    { key: 'reportKey', label: 'Report / photos (PDF)', type: 'file' }, { key: 'notes', label: 'Notes', type: 'textarea' },
  ],
  defaults: () => ({ type: 'ROUTINE', inspectionDate: today(), status: 'SCHEDULED', itemsJson: '[]' }),
  detail: (r) => { const items = parseItems(r.itemsJson) as any[]; return items.length ? <div className="mb">{items.map((i, n) => <div key={n} className="checklist-item"><span className="strong" style={{ width: 110 }}>{i.area}</span><span style={{ flex: 1 }}>{i.item}{i.note ? <span className="muted small"> · {i.note}</span> : null}</span><Badge value={i.condition} /></div>)}</div> : null; },
};

export const invoicesDef: ResourceDef = {
  key: 'invoices', title: 'Invoices', icon: 'receipt', path: '/api/invoices', sort: 'dueDate,desc', canCreate: admin, canEdit: () => false,
  createLabel: 'New charge', statusKey: 'status', statusOptions: ['OPEN', 'OVERDUE', 'PARTIAL', 'PAID', 'VOID'],
  columns: [
    { key: 'number', label: 'Invoice', render: (r) => <span className="mono small">{r.number}</span> },
    { key: 'unitId', label: 'Unit', type: 'unit', staffOnly: true },
    { key: 'description', label: 'Description', render: (r) => <span className="strong">{r.description}</span> },
    { key: 'category', label: 'Type', type: 'badge' },
    { key: 'dueDate', label: 'Due', type: 'date' },
    { key: 'amountCents', label: 'Amount', type: 'money' },
    { key: 'balance', label: 'Balance', num: true, render: (r) => <span className={r.amountCents - r.paidCents > 0 ? 'strong' : 'muted'}>{money(r.amountCents - r.paidCents)}</span> },
    { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'unitId', label: 'Unit', type: 'unit', required: true },
    { key: 'category', label: 'Type', type: 'select', options: ['DUES', 'RENT', 'FINE', 'AMENITY', 'PARKING', 'UTILITY', 'SPECIAL_ASSESSMENT', 'DEPOSIT', 'OTHER'] },
    { key: 'description', label: 'Description', required: true, full: true }, { key: 'amountCents', label: 'Amount', type: 'money', required: true },
    { key: 'dueDate', label: 'Due date', type: 'date', required: true },
  ],
  defaults: () => ({ category: 'OTHER', dueDate: addDays(today(), 14) }),
};

export const recurring: ResourceDef = {
  key: 'recurring-charges', title: 'Recurring charges', icon: 'refresh', path: '/api/recurring-charges', canCreate: admin, canEdit: (s) => s.isAdmin,
  createLabel: 'New recurring charge',
  columns: [
    { key: 'unitId', label: 'Unit', type: 'unit' }, { key: 'description', label: 'Description', render: (r) => <span className="strong">{r.description}</span> },
    { key: 'category', label: 'Type', type: 'badge' }, { key: 'frequency', label: 'Every', type: 'badge' },
    { key: 'amountCents', label: 'Amount', type: 'money' }, { key: 'nextRunDate', label: 'Next invoice', type: 'date' }, { key: 'active', label: 'Active', type: 'bool' },
  ],
  fields: [
    { key: 'unitId', label: 'Unit', type: 'unit', required: true }, { key: 'description', label: 'Description', required: true },
    { key: 'category', label: 'Type', type: 'select', options: ['DUES', 'RENT', 'PARKING', 'UTILITY', 'STORAGE', 'OTHER'] },
    { key: 'amountCents', label: 'Amount', type: 'money', required: true }, { key: 'frequency', label: 'Frequency', type: 'select', options: ['MONTHLY', 'QUARTERLY', 'ANNUAL'] },
    { key: 'nextRunDate', label: 'Next invoice date', type: 'date', required: true }, { key: 'dueInDays', label: 'Due after (days)', type: 'number' },
    { key: 'endDate', label: 'End date', type: 'date' }, { key: 'active', label: 'Active', type: 'check' },
  ],
  defaults: () => ({ category: 'DUES', frequency: 'MONTHLY', nextRunDate: today(), dueInDays: 10, active: true }),
};

export const expenses: ResourceDef = {
  key: 'expenses', title: 'Expenses', icon: 'card', path: '/api/expenses', sort: 'date,desc', canCreate: admin, canEdit: (s) => s.isAdmin, createLabel: 'Log expense',
  columns: [
    { key: 'date', label: 'Date', type: 'date' }, { key: 'category', label: 'Category', type: 'badge' },
    { key: 'description', label: 'Description', render: (r) => <span className="strong">{r.description || '—'}</span> },
    { key: 'vendorId', label: 'Vendor', type: 'vendor' }, { key: 'unitId', label: 'Unit', render: (r, lk) => (r.unitId ? lk.unitLabel(r.unitId) : <span className="muted">Common area</span>) },
    { key: 'amountCents', label: 'Amount', type: 'money' }, { key: 'receiptKey', label: 'Receipt', type: 'file' },
  ],
  fields: [
    { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'category', label: 'Category', type: 'select', required: true, options: ['LANDSCAPING', 'REPAIRS', 'UTILITIES', 'INSURANCE', 'MANAGEMENT', 'SECURITY', 'CLEANING', 'LEGAL', 'TAXES', 'RESERVE', 'MORTGAGE', 'SUPPLIES', 'OTHER'] },
    { key: 'amountCents', label: 'Amount', type: 'money', required: true }, { key: 'vendorId', label: 'Vendor', type: 'vendor' },
    { key: 'unitId', label: 'Unit (blank = common area)', type: 'unit' }, { key: 'paymentMethod', label: 'Paid by', type: 'select', options: ['ACH', 'CHECK', 'CARD', 'CASH', 'OTHER'] },
    { key: 'reference', label: 'Check # / reference' }, { key: 'glAccount', label: 'GL account', hint: 'for QuickBooks / Xero' },
    { key: 'description', label: 'Description', full: true }, { key: 'receiptKey', label: 'Receipt', type: 'file' },
  ],
  defaults: () => ({ date: today(), paymentMethod: 'ACH' }),
};

export const budgets: ResourceDef = {
  key: 'budgets', title: 'Budgets', icon: 'chart', path: '/api/budgets', canCreate: admin, canEdit: (s) => s.isAdmin, createLabel: 'Add budget line',
  columns: [
    { key: 'fiscalYear', label: 'Year' }, { key: 'kind', label: 'Kind', type: 'badge' }, { key: 'category', label: 'Category', render: (r) => <span className="strong">{title(r.category)}</span> },
    { key: 'annualAmountCents', label: 'Annual budget', type: 'money' }, { key: 'monthly', label: 'Monthly', num: true, render: (r) => money(Math.round(r.annualAmountCents / 12)) },
  ],
  fields: [
    { key: 'fiscalYear', label: 'Fiscal year', type: 'number', required: true }, { key: 'kind', label: 'Kind', type: 'select', options: ['EXPENSE', 'INCOME'] },
    { key: 'category', label: 'Category', type: 'select', required: true, options: ['DUES', 'RENT', 'FINE', 'AMENITY', 'PARKING', 'LANDSCAPING', 'REPAIRS', 'UTILITIES', 'INSURANCE', 'MANAGEMENT', 'SECURITY', 'CLEANING', 'LEGAL', 'TAXES', 'RESERVE', 'OTHER'] },
    { key: 'annualAmountCents', label: 'Annual amount', type: 'money', required: true }, { key: 'notes', label: 'Notes', type: 'textarea' },
  ],
  defaults: () => ({ fiscalYear: new Date().getFullYear(), kind: 'EXPENSE' }),
};

export const vendors: ResourceDef = {
  key: 'vendors', title: 'Vendors', subtitle: 'Contractors that receive routed work orders', icon: 'truck', path: '/api/vendors', createLabel: 'Add vendor',
  columns: [
    { key: 'name', label: 'Vendor', render: (r) => <div><div className="strong">{r.name}</div><div className="small muted">{r.contactName || r.email || ''}</div></div> },
    { key: 'trade', label: 'Trade', type: 'badge' }, { key: 'phone', label: 'Phone' },
    { key: 'insuranceExpiry', label: 'Insurance', render: (r) => r.insuranceExpiry ? <span className={daysUntil(r.insuranceExpiry) < 30 ? 'badge tone-red' : ''}>{date(r.insuranceExpiry)}</span> : <span className="badge tone-amber">Missing</span> },
    { key: 'w9OnFile', label: 'W-9', type: 'bool' }, { key: 'ratingAvg', label: 'Rating', render: (r) => r.ratingAvg ? '★ ' + Number(r.ratingAvg).toFixed(1) : '—' },
    { key: 'userId', label: 'App login', type: 'user' },
  ],
  fields: [
    { key: 'name', label: 'Company', required: true }, { key: 'trade', label: 'Trade', type: 'select', options: ['PLUMBING', 'ELECTRICAL', 'HVAC', 'LANDSCAPING', 'CLEANING', 'PEST', 'ROOFING', 'GENERAL', 'SECURITY', 'TOWING', 'OTHER'] },
    { key: 'contactName', label: 'Contact name' }, { key: 'phone', label: 'Phone', type: 'tel' }, { key: 'email', label: 'Email', type: 'email' },
    { key: 'userId', label: 'Vendor app login', type: 'user', hint: 'a user with role Vendor' }, { key: 'insuranceExpiry', label: 'Insurance expires', type: 'date' },
    { key: 'licenseNumber', label: 'License #' }, { key: 'taxId', label: 'Tax ID / EIN' }, { key: 'w9OnFile', label: 'W-9 on file', type: 'check' },
    { key: 'active', label: 'Active', type: 'check' }, { key: 'notes', label: 'Notes', type: 'textarea' },
  ],
  defaults: () => ({ trade: 'GENERAL', active: true }),
};

export const documents: ResourceDef = {
  key: 'documents', title: 'Documents', subtitle: 'Leases, notices, governing documents and compliance records', icon: 'file', path: '/api/documents', createLabel: 'Upload document',
  statusKey: 'category', statusOptions: ['GOVERNING', 'LEASE', 'NOTICE', 'MINUTES', 'FINANCIAL', 'COMPLIANCE', 'INSURANCE', 'FORM'],
  columns: [
    { key: 'title', label: 'Document', render: (r) => <span className="strong">{r.title}</span> }, { key: 'category', label: 'Category', type: 'badge' },
    { key: 'visibility', label: 'Visible to', render: (r, lk) => r.visibility === 'UNIT' ? lk.unitLabel(r.unitId) : title(r.visibility === 'ALL' ? 'Everyone' : 'Staff only') },
    { key: 'expiresOn', label: 'Expires', type: 'date' }, { key: 'createdAt', label: 'Added', type: 'date' }, { key: 'fileKey', label: 'File', type: 'file' },
  ],
  fields: [
    { key: 'title', label: 'Title', required: true, full: true }, { key: 'category', label: 'Category', type: 'select', options: ['LEASE', 'NOTICE', 'COMPLIANCE', 'GOVERNING', 'MINUTES', 'FINANCIAL', 'INSPECTION', 'INSURANCE', 'FORM', 'OTHER'] },
    { key: 'visibility', label: 'Visible to', type: 'select', options: ['ALL', 'STAFF', 'UNIT'] }, { key: 'unitId', label: 'Unit', type: 'unit', show: (f) => f.visibility === 'UNIT' },
    { key: 'expiresOn', label: 'Expires / renew by', type: 'date' }, { key: 'fileKey', label: 'File', type: 'file', required: true },
    { key: 'description', label: 'Description', type: 'textarea' },
  ],
  defaults: () => ({ category: 'NOTICE', visibility: 'ALL' }),
};

export const amenities: ResourceDef = {
  key: 'amenities', title: 'Amenities', icon: 'pool', path: '/api/amenities', canCreate: admin, canEdit: (s) => s.isAdmin, createLabel: 'Add amenity',
  columns: [
    { key: 'name', label: 'Amenity', render: (r) => <span className="strong">{r.name}</span> }, { key: 'kind', label: 'Type', type: 'badge' },
    { key: 'hours', label: 'Hours', render: (r) => `${(r.opensAt || '').slice(0, 5)}–${(r.closesAt || '').slice(0, 5)}` },
    { key: 'capacity', label: 'Capacity', num: true }, { key: 'feeCents', label: 'Fee', type: 'money' }, { key: 'requiresApproval', label: 'Approval', type: 'bool' }, { key: 'active', label: 'Open', type: 'bool' },
  ],
  fields: [
    { key: 'name', label: 'Name', required: true }, { key: 'kind', label: 'Type', type: 'select', options: ['POOL', 'CLUBHOUSE', 'GYM', 'TENNIS', 'PICKLEBALL', 'BBQ', 'PARTY_ROOM', 'GUEST_SUITE', 'EV_CHARGER', 'DOG_PARK', 'OTHER'] },
    { key: 'opensAt', label: 'Opens', type: 'time' }, { key: 'closesAt', label: 'Closes', type: 'time' },
    { key: 'capacity', label: 'Capacity', type: 'number' }, { key: 'maxHoursPerBooking', label: 'Max hours per booking', type: 'number' },
    { key: 'feeCents', label: 'Booking fee', type: 'money' }, { key: 'depositCents', label: 'Deposit', type: 'money' },
    { key: 'requiresApproval', label: 'Needs approval', type: 'check' }, { key: 'active', label: 'Open for booking', type: 'check' },
    { key: 'rules', label: 'Rules', type: 'textarea' }, { key: 'description', label: 'Description', type: 'textarea' },
  ],
  defaults: () => ({ kind: 'OTHER', opensAt: '08:00:00', closesAt: '22:00:00', capacity: 20, maxHoursPerBooking: 2, active: true }),
};

export const bookings: ResourceDef = {
  key: 'bookings', title: 'Bookings', icon: 'calendar', path: '/api/bookings', sort: 'startsAt,desc', canCreate: anyone, canEdit: ownerOrStaff, createLabel: 'Book an amenity',
  statusKey: 'status', statusOptions: ['CONFIRMED', 'PENDING', 'CANCELLED'],
  columns: [
    { key: 'amenityId', label: 'Amenity', type: 'amenity' }, { key: 'startsAt', label: 'From', type: 'datetime' }, { key: 'endsAt', label: 'To', type: 'datetime' },
    { key: 'unitId', label: 'Unit', type: 'unit' }, { key: 'guests', label: 'Guests', num: true }, { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'amenityId', label: 'Amenity', type: 'amenity', required: true }, { key: 'guests', label: 'Guests', type: 'number' },
    { key: 'startsAt', label: 'Start', type: 'datetime', required: true }, { key: 'endsAt', label: 'End', type: 'datetime', required: true },
    { key: 'unitId', label: 'Unit', type: 'unit', staffOnly: true }, { key: 'status', label: 'Status', type: 'select', options: ['CONFIRMED', 'PENDING', 'CANCELLED', 'REJECTED'], staffOnly: true },
    { key: 'notes', label: 'Notes', type: 'textarea' },
  ],
  defaults: () => { const s = new Date(); s.setDate(s.getDate() + 1); s.setHours(14, 0, 0, 0); const e = new Date(s); e.setHours(16); return { guests: 1, startsAt: localDateTime(s) + ':00', endsAt: localDateTime(e) + ':00' }; },
  rowActions: (r, { reload, toast, session }) => <>
    {session.isStaff && r.status === 'PENDING' && <Button size="sm" kind="success" onClick={() => api.put(`/api/bookings/${r.id}`, { ...r, status: 'CONFIRMED' }).then(() => { toast('Approved'); reload(); })}>Approve</Button>}
    {r.status !== 'CANCELLED' && (session.isStaff || r.ownerUserId === session.user?.id) && <Button size="sm" kind="ghost" onClick={async () => { if (await confirmDialog('Cancel this booking?')) api.put(`/api/bookings/${r.id}`, { ...r, status: 'CANCELLED' }).then(() => { toast('Cancelled'); reload(); }); }}>Cancel</Button>}
  </>,
};

export const announcements: ResourceDef = {
  key: 'announcements', title: 'Announcements', subtitle: 'Sent in-app, by push and email · emergencies also by SMS', icon: 'megaphone', path: '/api/announcements', createLabel: 'New announcement',
  columns: [
    { key: 'title', label: 'Title', render: (r) => <div><div className="strong">{r.pinned ? '📌 ' : ''}{r.title}</div><div className="small muted" style={{ maxWidth: 520, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.body}</div></div> },
    { key: 'priority', label: 'Priority', type: 'badge' }, { key: 'audience', label: 'Audience', type: 'badge' }, { key: 'createdAt', label: 'Posted', type: 'datetime' },
  ],
  fields: [
    { key: 'title', label: 'Title', required: true, full: true }, { key: 'body', label: 'Message', type: 'textarea' },
    { key: 'priority', label: 'Priority', type: 'select', options: ['NORMAL', 'IMPORTANT', 'EMERGENCY'] }, { key: 'audience', label: 'Audience', type: 'select', options: ['ALL', 'OWNERS', 'TENANTS', 'STAFF', 'BUILDING'] },
    { key: 'building', label: 'Building', show: (f) => f.audience === 'BUILDING' }, { key: 'pinned', label: 'Pin to top', type: 'check' },
    { key: 'expiresAt', label: 'Hide after', type: 'datetime' }, { key: 'attachmentKey', label: 'Attachment', type: 'file' },
  ],
  defaults: () => ({ priority: 'NORMAL', audience: 'ALL' }),
};

export const events: ResourceDef = {
  key: 'events', title: 'Events', icon: 'calendar', path: '/api/events', sort: 'startsAt,asc', createLabel: 'New event',
  columns: [
    { key: 'title', label: 'Event', render: (r) => <span className="strong">{r.title}</span> }, { key: 'category', label: 'Type', type: 'badge' },
    { key: 'startsAt', label: 'When', type: 'datetime' }, { key: 'location', label: 'Where' },
  ],
  fields: [
    { key: 'title', label: 'Title', required: true, full: true }, { key: 'category', label: 'Type', type: 'select', options: ['SOCIAL', 'MEETING', 'BOARD_MEETING', 'MAINTENANCE', 'HOLIDAY', 'CLASS', 'OTHER'] },
    { key: 'location', label: 'Location' }, { key: 'startsAt', label: 'Starts', type: 'datetime', required: true }, { key: 'endsAt', label: 'Ends', type: 'datetime' },
    { key: 'capacity', label: 'Capacity', type: 'number' }, { key: 'rsvpRequired', label: 'RSVP required', type: 'check' },
    { key: 'meetingUrl', label: 'Online meeting link', full: true }, { key: 'description', label: 'Description', type: 'textarea' },
  ],
  defaults: () => ({ category: 'SOCIAL' }),
  rowActions: (r, { toast }) => <Button size="sm" onClick={() => api.post('/api/rsvps', { eventId: r.id, guests: 1, status: 'GOING' }).then(() => toast("You're going! 🎉"))}>RSVP</Button>,
};

export const listings: ResourceDef = {
  key: 'listings', title: 'Marketplace', subtitle: 'Buy, sell, give away and lost & found between neighbors', icon: 'store', path: '/api/listings', canCreate: anyone, canEdit: ownerOrStaff,
  createLabel: 'Post listing', statusKey: 'category', statusOptions: ['FOR_SALE', 'FREE', 'WANTED', 'SERVICES', 'LOST_FOUND', 'HOUSING', 'CARPOOL'],
  columns: [
    { key: 'title', label: 'Listing', render: (r) => <div><div className="strong">{r.title}</div><div className="small muted">{r.description}</div></div> },
    { key: 'category', label: 'Category', type: 'badge' }, { key: 'priceCents', label: 'Price', render: (r) => (r.priceCents ? money(r.priceCents) : r.category === 'FREE' ? 'Free' : '—') },
    { key: 'ownerUserId', label: 'Posted by', type: 'user' }, { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'title', label: 'Title', required: true, full: true }, { key: 'category', label: 'Category', type: 'select', options: ['FOR_SALE', 'FREE', 'WANTED', 'SERVICES', 'LOST_FOUND', 'HOUSING', 'CARPOOL'] },
    { key: 'priceCents', label: 'Price', type: 'money' }, { key: 'contactPhone', label: 'Contact phone', type: 'tel' },
    { key: 'status', label: 'Status', type: 'select', options: ['ACTIVE', 'SOLD', 'CLOSED'] }, { key: 'description', label: 'Description', type: 'textarea' },
  ],
  defaults: () => ({ category: 'FOR_SALE', status: 'ACTIVE' }),
};

export const visitorPasses: ResourceDef = {
  key: 'visitor-passes', title: 'Visitor passes', icon: 'qr', path: '/api/visitor-passes', sort: 'validFrom,desc', canCreate: anyone, canEdit: ownerOrStaff, createLabel: 'New guest pass',
  statusKey: 'status', statusOptions: ['ACTIVE', 'USED', 'EXPIRED', 'REVOKED'],
  columns: [
    { key: 'guestName', label: 'Guest', render: (r) => <div><div className="strong">{r.guestName}</div><div className="small muted">{title(r.type)}{r.recurringDays ? ' · ' + r.recurringDays : ''}</div></div> },
    { key: 'unitId', label: 'Host unit', type: 'unit', staffOnly: true }, { key: 'validFrom', label: 'From', type: 'datetime' }, { key: 'validTo', label: 'Until', type: 'datetime' },
    { key: 'vehiclePlate', label: 'Vehicle', render: (r) => <span><PlateTag plate={r.vehiclePlate} state={r.vehicleState} />{r.needsParking && <span className="badge tone-blue plain" style={{ marginLeft: 6 }}>🅿 permit</span>}</span> },
    { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'guestName', label: 'Guest name', required: true }, { key: 'guestPhone', label: 'Guest phone', type: 'tel', hint: 'we can text the QR' },
    { key: 'type', label: 'Pass type', type: 'select', options: ['ONE_TIME', 'RECURRING', 'PERMANENT', 'DELIVERY', 'CONTRACTOR', 'RIDESHARE', 'PARTY'] },
    { key: 'recurringDays', label: 'Days', placeholder: 'MON,WED,FRI', show: (f) => f.type === 'RECURRING' },
    { key: 'validFrom', label: 'Valid from', type: 'datetime' }, { key: 'validTo', label: 'Valid until', type: 'datetime' },
    { key: 'vehiclePlate', label: 'Guest plate', type: 'plate' }, { key: 'vehicleState', label: 'Plate state', type: 'state' },
    { key: 'vehicleDescription', label: 'Car (make, color)' }, { key: 'needsParking', label: 'Visitor parking', type: 'check', placeholder: 'Issue a visitor parking permit for this car' },
    { key: 'maxUses', label: 'Max entries', type: 'number', show: (f) => f.type !== 'ONE_TIME' }, { key: 'notes', label: 'Note for the gate', type: 'textarea' },
    { key: 'status', label: 'Status', type: 'select', options: ['ACTIVE', 'REVOKED'], show: (f) => !!f.id },
  ],
  defaults: () => { const s = new Date(); const e = new Date(); e.setDate(e.getDate() + 1); e.setHours(22, 0, 0, 0); return { type: 'ONE_TIME', validFrom: localDateTime(s) + ':00', validTo: localDateTime(e) + ':00', maxUses: 1 }; },
};

export const vehicles: ResourceDef = {
  key: 'vehicles', title: 'Vehicles', icon: 'car', path: '/api/vehicles', canCreate: anyone, canEdit: ownerOrStaff, createLabel: 'Register vehicle',
  statusKey: 'status', statusOptions: ['ACTIVE', 'PENDING', 'INACTIVE', 'BANNED'],
  columns: [
    { key: 'plate', label: 'Plate', type: 'plate' },
    { key: 'make', label: 'Vehicle', render: (r) => <div><div className="strong">{[r.year, r.make, r.model].filter(Boolean).join(' ')}</div><div className="small muted">{r.color}{r.electric ? ' · ⚡ EV' : ''}</div></div> },
    { key: 'unitId', label: 'Unit', type: 'unit' }, { key: 'permitNumber', label: 'Permit', render: (r) => <span className="mono small">{r.permitNumber}</span> },
    { key: 'permitExpires', label: 'Permit expires', render: (r) => r.permitExpires ? <span className={daysUntil(r.permitExpires) < 30 ? 'badge tone-amber' : ''}>{date(r.permitExpires)}</span> : '—' },
    { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'plate', label: 'License plate', type: 'plate', required: true }, { key: 'plateState', label: 'State', type: 'state' },
    { key: 'make', label: 'Make' }, { key: 'model', label: 'Model' }, { key: 'year', label: 'Year', type: 'number' }, { key: 'color', label: 'Color' },
    { key: 'type', label: 'Type', type: 'select', options: ['CAR', 'SUV', 'TRUCK', 'VAN', 'MOTORCYCLE', 'RV', 'BOAT', 'TRAILER', 'COMMERCIAL'] },
    { key: 'electric', label: 'Electric vehicle', type: 'check' }, { key: 'unitId', label: 'Unit', type: 'unit', staffOnly: true },
    { key: 'gateTag', label: 'Gate tag / RFID', staffOnly: true }, { key: 'permitExpires', label: 'Permit expires', type: 'date', staffOnly: true },
    { key: 'status', label: 'Status', type: 'select', options: ['ACTIVE', 'PENDING', 'INACTIVE', 'BANNED'], staffOnly: true },
    { key: 'notes', label: 'Notes', type: 'textarea' },
  ],
  defaults: () => ({ type: 'CAR', plateState: 'TX' }),
};

export const parkingPermits: ResourceDef = {
  key: 'parking-permits', title: 'Parking permits', icon: 'ticket', path: '/api/parking-permits', sort: 'startsAt,desc', canCreate: anyone, canEdit: ownerOrStaff, createLabel: 'New parking permit',
  statusKey: 'status', statusOptions: ['ACTIVE', 'EXPIRED', 'REVOKED'],
  columns: [
    { key: 'permitCode', label: 'Permit', render: (r) => <span className="mono strong">{r.permitCode}</span> }, { key: 'plate', label: 'Plate', type: 'plate' },
    { key: 'guestName', label: 'Guest / company' }, { key: 'type', label: 'Type', type: 'badge' }, { key: 'unitId', label: 'Unit', type: 'unit' },
    { key: 'startsAt', label: 'From', type: 'datetime' }, { key: 'endsAt', label: 'Until', type: 'datetime' }, { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'plate', label: 'License plate', type: 'plate', required: true }, { key: 'plateState', label: 'State', type: 'state' },
    { key: 'guestName', label: 'Guest / company' }, { key: 'vehicleDescription', label: 'Vehicle description' },
    { key: 'type', label: 'Type', type: 'select', options: ['VISITOR', 'TEMPORARY', 'CONTRACTOR', 'MOVING', 'RENTAL'] },
    { key: 'startsAt', label: 'From', type: 'datetime' }, { key: 'endsAt', label: 'Until', type: 'datetime' },
    { key: 'unitId', label: 'Unit', type: 'unit', staffOnly: true }, { key: 'status', label: 'Status', type: 'select', options: ['ACTIVE', 'REVOKED'], show: (f) => !!f.id },
  ],
  defaults: () => { const s = new Date(); const e = new Date(); e.setHours(e.getHours() + 24); return { type: 'VISITOR', startsAt: localDateTime(s) + ':00', endsAt: localDateTime(e) + ':00', plateState: 'TX' }; },
};

export const parkingSpaces: ResourceDef = {
  key: 'parking-spaces', title: 'Parking spaces', icon: 'parking', path: '/api/parking-spaces', sort: 'label,asc', canCreate: admin, canEdit: (s) => s.isAdmin, createLabel: 'Add space',
  statusKey: 'type', statusOptions: ['ASSIGNED', 'VISITOR', 'EV', 'ACCESSIBLE', 'GARAGE', 'RESERVED'],
  columns: [
    { key: 'label', label: 'Space', render: (r) => <span className="strong mono">{r.label}</span> }, { key: 'lot', label: 'Lot' }, { key: 'type', label: 'Type', type: 'badge' },
    { key: 'assignedUnitId', label: 'Assigned to', type: 'unit' }, { key: 'monthlyFeeCents', label: 'Monthly fee', type: 'money' }, { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'label', label: 'Space label', required: true }, { key: 'lot', label: 'Lot / garage' },
    { key: 'type', label: 'Type', type: 'select', options: ['ASSIGNED', 'RESERVED', 'VISITOR', 'EV', 'ACCESSIBLE', 'GARAGE', 'MOTORCYCLE', 'RV', 'LOADING'] },
    { key: 'assignedUnitId', label: 'Assigned unit', type: 'unit' }, { key: 'monthlyFeeCents', label: 'Monthly fee', type: 'money' },
    { key: 'covered', label: 'Covered', type: 'check' }, { key: 'status', label: 'Status', type: 'select', options: ['AVAILABLE', 'OCCUPIED', 'OUT_OF_SERVICE'] },
    { key: 'notes', label: 'Notes', type: 'textarea' },
  ],
  defaults: () => ({ lot: 'Main lot', type: 'ASSIGNED', status: 'AVAILABLE' }),
};

export const violations: ResourceDef = {
  key: 'parking-violations', title: 'Violations', icon: 'alert', path: '/api/parking-violations', sort: 'observedAt,desc', createLabel: 'Report violation',
  statusKey: 'status', statusOptions: ['OPEN', 'APPEALED', 'PAID', 'RESOLVED', 'DISMISSED'],
  columns: [
    { key: 'plate', label: 'Plate', type: 'plate' }, { key: 'type', label: 'Violation', type: 'badge' }, { key: 'location', label: 'Location' },
    { key: 'observedAt', label: 'Observed', type: 'datetime' }, { key: 'unitId', label: 'Unit', type: 'unit' },
    { key: 'action', label: 'Action', type: 'badge' }, { key: 'fineCents', label: 'Fine', type: 'money' }, { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'plate', label: 'License plate', type: 'plate', required: true }, { key: 'plateState', label: 'State', type: 'state' },
    { key: 'type', label: 'Violation', type: 'select', options: ['NO_PERMIT', 'EXPIRED_PERMIT', 'WRONG_SPACE', 'FIRE_LANE', 'ACCESSIBLE_SPACE', 'VISITOR_OVERSTAY', 'ABANDONED', 'DOUBLE_PARKED', 'OVERNIGHT', 'COMMERCIAL', 'OTHER'] },
    { key: 'action', label: 'Action', type: 'select', options: ['WARNING', 'FINE', 'BOOT', 'TOW'] }, { key: 'location', label: 'Location / space' },
    { key: 'observedAt', label: 'Observed at', type: 'datetime' }, { key: 'fineCents', label: 'Fine (blank = community default)', type: 'money', show: (f) => f.action === 'FINE' },
    { key: 'towCompany', label: 'Tow company', show: (f) => f.action === 'TOW' }, { key: 'unitId', label: 'Unit (auto from plate)', type: 'unit' },
    { key: 'status', label: 'Status', type: 'select', options: ['OPEN', 'PAID', 'APPEALED', 'DISMISSED', 'RESOLVED'], show: (f) => !!f.id },
    { key: 'notes', label: 'Notes', type: 'textarea' },
  ],
  defaults: () => ({ type: 'NO_PERMIT', action: 'WARNING', observedAt: localDateTime() + ':00' }),
  rowActions: (r, { reload, toast, session }) => <>
    {!session.isStaff && r.status === 'OPEN' && <Button size="sm" onClick={() => { const t = prompt('Why should this be dismissed?'); if (t) act(`/api/parking-violations/${r.id}/appeal`, 'Appeal sent to the board', reload, toast, { text: t }); }}>Appeal</Button>}
    {session.isAdmin && r.status === 'APPEALED' && <><Button size="sm" kind="success" onClick={() => act(`/api/parking-violations/${r.id}/decide?outcome=DISMISSED`, 'Dismissed', reload, toast)}>Dismiss</Button>
      <Button size="sm" onClick={() => act(`/api/parking-violations/${r.id}/decide?outcome=RESOLVED`, 'Upheld', reload, toast)}>Uphold</Button></>}
  </>,
};

export const gateLogs: ResourceDef = {
  key: 'gate-logs', title: 'Gate log', icon: 'gate', path: '/api/gate-logs', canCreate: () => false, canEdit: () => false,
  columns: [
    { key: 'createdAt', label: 'Time', type: 'datetime' }, { key: 'direction', label: 'Dir', type: 'badge' }, { key: 'plate', label: 'Plate', type: 'plate' },
    { key: 'personName', label: 'Person' }, { key: 'method', label: 'Method', type: 'badge' }, { key: 'gateName', label: 'Gate' },
    { key: 'allowed', label: 'Result', render: (r) => (r.allowed ? <Badge value="ALLOWED" tone="green" /> : <Badge value={'DENIED' + (r.note ? ' – ' + r.note : '')} tone="red" />) },
  ],
  fields: [],
};

export const reservations: ResourceDef = {
  key: 'reservations', title: 'Reservations', icon: 'bed', path: '/api/reservations', sort: 'checkIn,desc', createLabel: 'New reservation',
  statusKey: 'status', statusOptions: ['BOOKED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED'],
  columns: [
    { key: 'guestName', label: 'Guest', render: (r) => <div><div className="strong">{r.guestName}</div><div className="small muted">{r.guests} guests · {title(r.source)}</div></div> },
    { key: 'unitId', label: 'Unit', type: 'unit' }, { key: 'checkIn', label: 'Check-in', type: 'date' }, { key: 'checkOut', label: 'Check-out', type: 'date' },
    { key: 'totalCents', label: 'Total', type: 'money' }, { key: 'paid', label: 'Paid', num: true, render: (r) => <span className={r.paidCents >= r.totalCents ? 'tone-green badge plain' : ''}>{money(r.paidCents)}</span> },
    { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'unitId', label: 'Unit', type: 'unit', required: true }, { key: 'guests', label: 'Guests', type: 'number' },
    { key: 'guestName', label: 'Guest name', required: true }, { key: 'guestEmail', label: 'Email', type: 'email' }, { key: 'guestPhone', label: 'Phone', type: 'tel' },
    { key: 'checkIn', label: 'Check-in', type: 'date', required: true }, { key: 'checkOut', label: 'Check-out', type: 'date', required: true },
    { key: 'source', label: 'Channel', type: 'select', options: ['DIRECT', 'AIRBNB', 'VRBO', 'BOOKING_COM', 'EXPEDIA', 'RESIDENT_GUEST', 'OTHER'] },
    { key: 'externalRef', label: 'Channel confirmation #' }, { key: 'hostUnitId', label: 'Hosting resident (bill to unit)', type: 'unit', show: (f) => f.source === 'RESIDENT_GUEST' },
    { key: 'status', label: 'Status', type: 'select', options: ['INQUIRY', 'BOOKED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW'] },
    { key: 'notes', label: 'Notes', type: 'textarea' },
  ],
  defaults: () => ({ guests: 2, checkIn: today(), checkOut: addDays(today(), 2), source: 'DIRECT', status: 'BOOKED' }),
  detail: (r) => <div className="card" style={{ padding: 14, marginBottom: 16, background: 'var(--surface-2)' }}>
    <div className="row between"><span>{money(r.nightlyRateCents)} avg / night</span><span>Cleaning {money(r.cleaningFeeCents)}</span><span>Tax {money(r.taxCents)}</span><span className="strong">Total {money(r.totalCents)}</span></div>
    {r.accessCode && <div className="mt small">Door code: <span className="mono strong">{r.accessCode}</span></div>}
  </div>,
  rowActions: (r, { reload, toast }) => <>
    {r.status === 'BOOKED' && <Button size="sm" kind="primary" onClick={() => act(`/api/stay/reservations/${r.id}/check-in`, 'Checked in', reload, toast)}>Check in</Button>}
    {r.status === 'CHECKED_IN' && <Button size="sm" kind="success" onClick={() => act(`/api/stay/reservations/${r.id}/check-out`, 'Checked out – turnover cleaning scheduled', reload, toast)}>Check out</Button>}
    {r.paidCents < r.totalCents && r.status !== 'CANCELLED' && <Button size="sm" onClick={() => act(`/api/stay/reservations/${r.id}/payment?amountCents=${r.totalCents - r.paidCents}`, 'Payment recorded', reload, toast)}>Mark paid</Button>}
  </>,
};

export const rateRules: ResourceDef = {
  key: 'rate-rules', title: 'Rates', icon: 'dollar', path: '/api/rate-rules', canCreate: admin, canEdit: (s) => s.isAdmin, createLabel: 'Add rate',
  columns: [
    { key: 'name', label: 'Rate', render: (r) => <span className="strong">{r.name}</span> }, { key: 'unitId', label: 'Unit', render: (r, lk) => (r.unitId ? lk.unitLabel(r.unitId) : 'All short-stay units') },
    { key: 'startDate', label: 'From', type: 'date' }, { key: 'endDate', label: 'To', type: 'date' }, { key: 'nightlyRateCents', label: 'Nightly', type: 'money' },
    { key: 'minNights', label: 'Min nights', num: true }, { key: 'weekendOnly', label: 'Fri/Sat only', type: 'bool' },
  ],
  fields: [
    { key: 'name', label: 'Name', required: true }, { key: 'unitId', label: 'Unit (blank = all)', type: 'unit' },
    { key: 'startDate', label: 'From', type: 'date', required: true }, { key: 'endDate', label: 'To', type: 'date', required: true },
    { key: 'nightlyRateCents', label: 'Nightly rate', type: 'money', required: true }, { key: 'minNights', label: 'Minimum nights', type: 'number' },
    { key: 'weekendOnly', label: 'Weekend nights only', type: 'check' },
  ],
  defaults: () => ({ startDate: today(), endDate: addDays(today(), 90), minNights: 1 }),
};

export const housekeeping: ResourceDef = {
  key: 'housekeeping', title: 'Housekeeping', icon: 'broom', path: '/api/housekeeping', sort: 'date,asc', createLabel: 'Add task',
  statusKey: 'status', statusOptions: ['PENDING', 'IN_PROGRESS', 'DONE', 'ISSUE'],
  columns: [
    { key: 'date', label: 'Date', type: 'date' }, { key: 'unitId', label: 'Unit', type: 'unit' }, { key: 'type', label: 'Task', type: 'badge' },
    { key: 'assignedToUserId', label: 'Assigned to', type: 'user' }, { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'unitId', label: 'Unit', type: 'unit', required: true }, { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'type', label: 'Task', type: 'select', options: ['TURNOVER', 'DEEP_CLEAN', 'INSPECTION', 'LINEN', 'RESTOCK', 'COMMON_AREA'] },
    { key: 'assignedToUserId', label: 'Assigned to', type: 'user' }, { key: 'status', label: 'Status', type: 'select', options: ['PENDING', 'IN_PROGRESS', 'DONE', 'ISSUE'] },
    { key: 'notes', label: 'Notes', type: 'textarea' },
  ],
  defaults: () => ({ date: today(), type: 'TURNOVER', status: 'PENDING', checklistJson: '[]' }),
  rowActions: (r, { reload, toast }) => r.status !== 'DONE' && <Button size="sm" kind="success" icon="check" onClick={() => api.put(`/api/housekeeping/${r.id}`, { ...r, status: 'DONE' }).then(() => { toast('Marked done'); reload(); })}>Done</Button>,
};

export const webhooks: ResourceDef = {
  key: 'webhooks', title: 'Webhooks', icon: 'link', path: '/api/webhooks', canCreate: admin, canEdit: (s) => s.isAdmin, createLabel: 'Add webhook',
  columns: [
    { key: 'url', label: 'URL', render: (r) => <span className="mono small">{r.url}</span> }, { key: 'events', label: 'Events' },
    { key: 'active', label: 'Active', type: 'bool' }, { key: 'lastStatus', label: 'Last result', render: (r) => (r.lastStatus ? <Badge value={String(r.lastStatus)} tone={r.lastStatus < 300 ? 'green' : 'red'} plain /> : '—') },
    { key: 'lastDeliveredAt', label: 'Last sent', type: 'datetime' },
  ],
  fields: [
    { key: 'url', label: 'URL', required: true, full: true, placeholder: 'https://hooks.zapier.com/…' },
    { key: 'events', label: 'Events', full: true, hint: '* for all, or e.g. payment.received,visitor.checked_in' },
    { key: 'secret', label: 'Signing secret', hint: 'HMAC-SHA256 in X-CommunityNest-Signature' }, { key: 'active', label: 'Active', type: 'check' },
  ],
  defaults: () => ({ events: '*', active: true, secret: Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) }),
};

// ---------------------------------------------------------------- helpers
export function daysUntil(d: string) {
  return Math.round((new Date(d + (d.length === 10 ? 'T00:00:00' : '')).getTime() - Date.now()) / 86400000);
}
export function parseItems(json?: string): any[] {
  try { const v = JSON.parse(json || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
export async function act(path: string, ok: string, reload: () => void, toast: (t: string, e?: boolean) => void, body?: unknown) {
  try { await api.post(path, body); toast(ok); reload(); } catch (e: any) { toast(e.message, true); }
}
export { dateTime };
