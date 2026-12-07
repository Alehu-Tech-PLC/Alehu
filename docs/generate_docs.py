"""Generate Alehu Technologies PLC business and technical PDF presentations."""
from pathlib import Path

from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    ListFlowable, ListItem, PageBreak, Paragraph,
    SimpleDocTemplate, Spacer, Table, TableStyle,
)

# â”€â”€ Brand colours (new palette) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
ROSE    = HexColor('#E8637A')
DARK    = HexColor('#0D0D0D')
CREAM   = HexColor('#FAF7F4')
GOLD    = HexColor('#D4943A')
DANGER  = HexColor('#C02838')
MUTED   = HexColor('#6B6460')
SURFACE = HexColor('#FFFFFF')

OUT = Path(__file__).resolve().parent


# â”€â”€ Shared style factory â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
def styles():
    base = getSampleStyleSheet()
    base.add(ParagraphStyle('AKicker',  fontName='Helvetica-Bold', fontSize=10, textColor=ROSE,  spaceAfter=6))
    base.add(ParagraphStyle('ATitle',   fontName='Times-Bold',     fontSize=28, leading=34, textColor=DARK, spaceAfter=10))
    base.add(ParagraphStyle('ASub',     fontName='Helvetica',      fontSize=12, leading=18, textColor=MUTED, spaceAfter=10))
    base.add(ParagraphStyle('AH',       fontName='Times-Bold',     fontSize=15, textColor=DARK,  spaceBefore=14, spaceAfter=7))
    base.add(ParagraphStyle('AP',       fontName='Helvetica',      fontSize=10.5, leading=15, textColor=DARK, spaceAfter=8))
    base.add(ParagraphStyle('ABullet',  fontName='Helvetica',      fontSize=10.5, leading=15, textColor=DARK))
    base.add(ParagraphStyle('AFooter',  fontName='Helvetica',      fontSize=8,  textColor=ROSE))
    base.add(ParagraphStyle('AMono',    fontName='Courier',        fontSize=9,  leading=13, textColor=DARK, spaceAfter=4))
    return base


def header_footer(canvas, doc):
    canvas.saveState()
    # Header bar
    canvas.setFillColor(DARK)
    canvas.rect(0, A4[1] - 16 * mm, A4[0], 16 * mm, fill=1, stroke=0)
    canvas.setFillColor(white)
    canvas.setFont('Times-Bold', 11)
    canvas.drawString(18 * mm, A4[1] - 10 * mm, 'Alehu Technologies PLC  Â·  Confidential')
    # Footer bar
    canvas.setFillColor(ROSE)
    canvas.rect(0, 0, A4[0], 10 * mm, fill=1, stroke=0)
    canvas.setFillColor(white)
    canvas.setFont('Helvetica', 8)
    canvas.drawString(18 * mm, 3.5 * mm, 'Internal startup materials â€” do not redistribute')
    canvas.drawRightString(A4[0] - 18 * mm, 3.5 * mm, f'Page {doc.page}')
    canvas.restoreState()


def bullets(items, s):
    return ListFlowable(
        [ListItem(Paragraph(item, s['ABullet']), leftIndent=8, bulletColor=ROSE) for item in items],
        bulletType='bullet', leftIndent=16, spaceAfter=8,
    )


def tbl(rows, col_widths=None):
    cw = col_widths or [70 * mm, 105 * mm]
    t = Table(rows, colWidths=cw)
    t.setStyle(TableStyle([
        ('BACKGROUND',  (0, 0), (-1, 0), DARK),
        ('TEXTCOLOR',   (0, 0), (-1, 0), white),
        ('FONTNAME',    (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTNAME',    (0, 1), (-1, -1), 'Helvetica'),
        ('FONTSIZE',    (0, 0), (-1, -1), 9),
        ('BACKGROUND',  (0, 1), (-1, -1), CREAM),
        ('TEXTCOLOR',   (0, 1), (-1, -1), DARK),
        ('VALIGN',      (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING',(0, 0), (-1, -1), 8),
        ('TOPPADDING',  (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING',(0,0), (-1, -1), 6),
        ('GRID',        (0, 0), (-1, -1), 0.3, ROSE),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [CREAM, SURFACE]),
    ]))
    return t


# â”€â”€ Business PDF â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
def business_pdf():
    s = styles()
    doc = SimpleDocTemplate(
        str(OUT / 'Alehu_Business_Presentation.pdf'),
        pagesize=A4,
        leftMargin=18*mm, rightMargin=18*mm,
        topMargin=24*mm,  bottomMargin=18*mm,
        title='Alehu Technologies PLC â€” Business Presentation',
        author='Alehu Technologies PLC',
    )
    story = [
        Paragraph('CONFIDENTIAL  Â·  COMPANY PROFILE', s['AKicker']),
        Paragraph('Alehu Technologies PLC', s['ATitle']),
        Paragraph('Smart Child Safety Systems â€” protecting children through edge AI and real-time guardian intelligence.', s['ASub']),
        Paragraph(
            'Alehu Technologies PLC is an innovative technology venture headquartered in Addis Ababa, Ethiopia, '
            'dedicated to protecting children through intelligent, real-time wearable monitoring. Our smart wristband '
            'combines on-device edge AI with encrypted cloud telemetry to deliver instant alerts to parents, schools, '
            'and law enforcement â€” without compromising child privacy.',
            s['AP'],
        ),

        Paragraph('Mission', s['AH']),
        Paragraph(
            'To develop innovative child-safety solutions that combine smart wearable devices, artificial intelligence, '
            'and real-time monitoring to help parents protect their children and enable timely law-enforcement responses '
            'to safety incidents â€” without compromising freedom or privacy.',
            s['AP'],
        ),

        Paragraph('Vision', s['AH']),
        Paragraph(
            'To create a world where every child is safer and every parent has greater peace of mind through intelligent, '
            'accessible technology â€” and to become a globally trusted leader in smart child protection systems.',
            s['AP'],
        ),

        Paragraph('Strategic metrics', s['AH']),
        tbl([
            ['Metric',                   'Target / claim'],
            ['Alert latency',            'Under 1.2 seconds end-to-end'],
            ['AI detection accuracy',    '99.4%'],
            ['Active protection',        '24 / 7 â€” no cloud dependency required'],
            ['Telemetry',                '100% encrypted, no raw audio storage'],
            ['Device battery life',      'Up to 5 days per charge'],
            ['Multi-sensor escalation',  'AUTO â€” 2+ sensors â†’ police notified instantly'],
        ]),

        Paragraph('Core value pillars', s['AH']),
        bullets([
            '<b>Proactive protection:</b> shift from passive tracking to on-device threat assessment. '
            'The band detects distress, impact, geofence breaches, and SOS locally.',
            '<b>Privacy first:</b> zero raw audio or image storage. Edge inference keeps a child\'s world '
            'private while still reaching a guardian in time.',
            '<b>Seamless utility:</b> long battery life, water-resistant child-proof design, and calm '
            'role-specific dashboards instead of a single noisy feed.',
        ], s),

        PageBreak(),
        Paragraph('The Alehu ecosystem', s['AH']),
        tbl([
            ['Layer',                    'Role'],
            ['Alehu Band (Phase 1)',      'Wristband wearable: IMU, MEMS mic, GNSS, LTE-M, SOS button'],
            ['On-device edge AI',         'Fall, acoustic, geofence, SOS classified locally without cloud'],
            ['Encrypted ingest API',      'Compact telemetry: battery, GPS, firmware, alert type'],
            ['Four-role dashboard',       'Parent, Officer, Admin, Guardian â€” each scoped to their tasks'],
            ['Multi-sensor escalation',   '2+ sensors on same device â†’ auto-escalates to police officer portal'],
        ]),

        Paragraph('Platform portals', s['AH']),
        tbl([
            ['Portal',          'Who uses it',                     'Key capabilities'],
            ['Parent',          'Child\'s guardian / parent',      'Live GPS, battery, alert timeline, Maps link'],
            ['Officer',         'Law enforcement officer',         'Escalation command center, GPS dispatch, SOS events'],
            ['Admin',           'Alehu staff',                     'Full CRUD: users, devices, customers, alerts'],
            ['Guardian',        'School / daycare operator',       'Fleet overview, health scores, alert feed'],
        ], col_widths=[45*mm, 55*mm, 75*mm]),

        Paragraph('Multi-sensor escalation â€” the core innovation', s['AH']),
        Paragraph(
            'When two or more different sensor types (e.g. fall detection + geofence breach, or acoustic distress + '
            'silent SOS) fire on the same child\'s band within a configurable time window (default 5 minutes), '
            'the system automatically:',
            s['AP'],
        ),
        bullets([
            'Classifies the threat level as HIGH (2 sensors) or CRITICAL (3+ sensors)',
            'Surfaces a live escalation card in the Officer portal with a pulsing alert indicator',
            'Provides the GPS coordinates with a direct Google Maps dispatch link',
            'Allows one-click incident closure that acknowledges all device alerts simultaneously',
        ], s),

        Paragraph('Device health scoring', s['AH']),
        tbl([
            ['Component',         'Points',  'Logic'],
            ['Battery level',     '0â€“40 pts', '40 Ã— battery% / 100'],
            ['Recency',           '0â€“40 pts', 'Full if seen < 5 min; 0 if > 24 h'],
            ['Online status',     '0â€“20 pts', '20 for active, 5 for inactive'],
            ['Critical alerts',   'âˆ’10/alert', 'Penalty per open critical alert'],
        ], col_widths=[55*mm, 35*mm, 85*mm]),

        Paragraph('Go-to-market', s['AH']),
        Paragraph(
            'Phase 1 targets urban parents, primary schools, and daycare centers in Addis Ababa through '
            'direct-to-consumer channels and B2B education partnerships. The wristband launches first; '
            'bracelet, necklace pendant, and ring form factors follow in Phase 2.',
            s['AP'],
        ),

        Paragraph('Leadership', s['AH']),
        tbl([
            ['Role',                            'Focus'],
            ['Hilina Mulugeta â€” CEO',            'Vision, product direction, corporate strategy, growth'],
            ['Kaleab Mulugeta â€” AI & Hardware',  'Firmware, embedded systems, on-device AI models'],
            ['Gashaw Taye â€” Mobile & Cloud',     'Apps, secure backends, real-time guardian notifications'],
        ]),

        Paragraph('Inquiries', s['AH']),
        Paragraph(
            'Headquarters: Addis Ababa, Ethiopia<br/>'
            'General: contact@alehu.ai<br/>'
            'Partnerships: partnerships@alehu.ai<br/>'
            'Investors: ir@alehu.ai',
            s['AP'],
        ),
    ]
    doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)


# â”€â”€ Technical PDF â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
def technical_pdf():
    s = styles()
    doc = SimpleDocTemplate(
        str(OUT / 'Alehu_Technical_Documentation.pdf'),
        pagesize=A4,
        leftMargin=18*mm, rightMargin=18*mm,
        topMargin=24*mm,  bottomMargin=18*mm,
        title='Alehu Technologies PLC â€” Technical Documentation',
        author='Alehu Technologies PLC',
    )
    story = [
        Paragraph('CONFIDENTIAL  Â·  ENGINEERING PACK', s['AKicker']),
        Paragraph('Alehu MVP â€” Technical Documentation', s['ATitle']),
        Paragraph(
            'Next.js 15 frontend Â· Flask 3 backend Â· PostgreSQL Â· multi-sensor escalation Â· '
            'four-role RBAC Â· wearable ingest Â· Neon cloud database Â· Vercel deployment.',
            s['ASub'],
        ),

        Paragraph('System architecture', s['AH']),
        bullets([
            '<b>Frontend:</b> Next.js 15 App Router, React 19, TypeScript, Tailwind CSS. '
            'Four role-gated dashboards (Guardian, Parent, Officer, Admin) + public marketing site. '
            'Dark/light theme via next-themes. CSS variable design system.',
            '<b>Backend:</b> Python 3.12, Flask 3, SQLAlchemy 2, Flask-Migrate (Alembic), '
            'Flask-JWT-Extended, Flask-Bcrypt, Flask-CORS, Marshmallow schemas.',
            '<b>Database:</b> PostgreSQL (Neon cloud). Tables: users, roles, permissions, '
            'customers, devices, alerts.',
            '<b>Wearable ingest:</b> firmware POSTs compact telemetry to '
            '<font face="Courier">/api/ingest/telemetry</font> using JWT or X-Device-Key header.',
            '<b>Deployment:</b> Backend on Vercel (Python serverless), Frontend on Vercel (Next.js), '
            'Database on Neon (serverless PostgreSQL).',
        ], s),

        Paragraph('API endpoints', s['AH']),
        tbl([
            ['Area',         'Method',  'Endpoint'],
            ['Health',       'GET',     '/api/health'],
            ['Contact',      'POST',    '/api/contact'],
            ['Auth',         'POST',    '/api/auth/register  login  logout  refresh'],
            ['Auth',         'GET',     '/api/auth/me'],
            ['Users',        'CRUD',    '/api/users  /api/users/:id'],
            ['Customers',    'CRUD',    '/api/customers  /api/customers/:id'],
            ['Devices',      'CRUD',    '/api/devices  /api/devices/:id'],
            ['Alerts',       'CRUD',    '/api/alerts  /api/alerts/:id'],
            ['Alerts',       'POST',    '/api/alerts/:id/acknowledge'],
            ['Dashboard',    'GET',     '/api/dashboard/summary'],
            ['Dashboard',    'GET',     '/api/dashboard/notifications'],
            ['Dashboard',    'GET',     '/api/dashboard/health-scores'],
            ['Parent',       'GET',     '/api/dashboard/parent/summary'],
            ['Police',       'GET',     '/api/dashboard/police/summary'],
            ['Police',       'GET',     '/api/dashboard/police/escalations'],
            ['Police',       'POST',    '/api/dashboard/police/acknowledge/:id'],
            ['Police',       'POST',    '/api/dashboard/police/acknowledge-all-device/:id'],
            ['Admin',        'GET',     '/api/dashboard/admin/summary  /users'],
            ['Admin',        'POST',    '/api/dashboard/admin/users/:id/toggle-active'],
            ['Ingest',       'POST',    '/api/ingest/telemetry'],
            ['Roles',        'CRUD',    '/api/roles  /api/roles/:id/permissions'],
            ['Permissions',  'CRUD',    '/api/permissions'],
        ], col_widths=[35*mm, 25*mm, 115*mm]),

        PageBreak(),
        Paragraph('Multi-sensor escalation algorithm', s['AH']),
        Paragraph(
            'The <font face="Courier">_detect_escalations(window_minutes)</font> function in '
            '<font face="Courier">dashboard_police.py</font>:',
            s['AP'],
        ),
        bullets([
            'Queries all unacknowledged alerts created within the last N minutes',
            'Groups alerts by device_id',
            'For each device, counts distinct alert_type values',
            'Returns devices where distinct sensor count â‰¥ 2',
            'Threat level: HIGH for 2 sensors, CRITICAL for 3+',
            'Sorted by sensor count descending (most urgent first)',
        ], s),

        Paragraph('Device health scoring', s['AH']),
        Paragraph(
            'Computed in <font face="Courier">dashboard.py::_device_health_score(device, open_alert_count)</font>. '
            'Returns score (0â€“100), grade (Aâ€“F), and label.',
            s['AP'],
        ),
        tbl([
            ['Component',       'Max pts', 'Formula'],
            ['Battery',         '40',      '40 Ã— battery_level / 100'],
            ['Recency',         '40',      '40 Ã— (1 âˆ’ age_hours / 24), capped 0â€“40'],
            ['Online status',   '20',      '20 if active, 5 if inactive, 0 otherwise'],
            ['Alert penalty',   'âˆ’10Ã—n',   'Deducted per open critical alert'],
        ], col_widths=[55*mm, 20*mm, 100*mm]),

        Paragraph('User roles and permissions', s['AH']),
        tbl([
            ['Role',            'Dashboard path',           'Key permissions'],
            ['admin',           '/admin',                   'Full CRUD on all resources'],
            ['parent',          '/parent',                  'Read own devices + alerts'],
            ['police_officer',  '/police_officer',          'Read all alerts, acknowledge, escalation'],
            ['user',            '/app',                     'Read devices, customers, alerts'],
        ], col_widths=[35*mm, 45*mm, 95*mm]),

        Paragraph('Security', s['AH']),
        bullets([
            'Passwords hashed with bcrypt â€” plaintext never stored.',
            'JWT access token (8 h dev, 30 min prod) + 30-day refresh token.',
            'Logout adds JTI to in-memory blocklist (replace with Redis in production).',
            'RBAC via <font face="Courier">@role_required</font> and '
            '<font face="Courier">@role_required_any</font> decorators.',
            'CORS locked to frontend origin via CORS_ORIGINS env var.',
            'No raw audio or image payload accepted by any API endpoint.',
            'All Neon connections use sslmode=require.',
            'Rotate SECRET_KEY, JWT_SECRET_KEY, DEVICE_INGEST_KEY before any public deploy.',
        ], s),

        Paragraph('Frontend design system', s['AH']),
        tbl([
            ['Token',           'Light mode',    'Dark mode',    'Use'],
            ['--ink',           '#0D0D0D',       '#F0EBE5',      'Primary text'],
            ['--ink-muted',     '#6B6460',       '#A89F97',      'Secondary text'],
            ['--canvas',        '#FAF7F4',       '#141210',      'Page background'],
            ['--surface',       '#FFFFFF',       '#1E1B18',      'Card background'],
            ['--surface-2',     '#F4F1ED',       '#272320',      'Inset rows'],
            ['--border',        '#E8E2DB',       '#2E2B2B',      'Dividers, borders'],
            ['--accent',        '#E8637A',       '#F07588',      'Rose â€” buttons, active'],
            ['--warn',          '#C97C20',       '#E8A03A',      'Gold â€” warnings'],
            ['--danger',        '#C02838',       '#F05060',      'Crimson â€” critical'],
        ], col_widths=[30*mm, 28*mm, 28*mm, 89*mm]),

        Paragraph('Local development', s['AH']),
        Paragraph('<b>Backend:</b>', s['AP']),
        Paragraph(
            'cd backend Â· python -m venv venv Â· .\\venv\\Scripts\\Activate.ps1 Â· '
            'pip install -r requirements.txt Â· copy .env.example .env Â· '
            'flask db upgrade Â· python run.py --seed Â· python run.py',
            s['AMono'],
        ),
        Paragraph('<b>Frontend:</b>', s['AP']),
        Paragraph(
            'cd frontend Â· npm install Â· copy .env.example .env.local Â· npm run dev',
            s['AMono'],
        ),

        PageBreak(),
        Paragraph('Hardware guidance â€” Alehu Band v1', s['AH']),
        Paragraph(
            'Design goal: a child-safe, water-resistant wearable that classifies distress and motion '
            'on-device, then sends a tiny encrypted event. Prefer globally sourceable parts with '
            'Ethiopia-friendly LTE-M / NB-IoT coverage.',
            s['AP'],
        ),
        tbl([
            ['Function',         'Recommended parts'],
            ['Main MCU',         'ESP32-S3 (Wi-Fi/BLE prototype) Â· nRF52840 (production, low power)'],
            ['Cellular',         'SIM7080G or Quectel BG95 LTE-M/NB-IoT + nano-SIM'],
            ['GNSS',             'Quectel L76-L or ATGM336H + ceramic patch antenna'],
            ['IMU',              'Bosch BMI270 or ICM-42670-P (6-axis, low power)'],
            ['Microphone',       'Knowles analog MEMS â€” inference on-device, never stream audio'],
            ['SOS button',       'Sealed tactile switch, recessed, double-press firmware debounce'],
            ['Battery',          '400â€“800 mAh LiPo + protection PCB + USB-C (TP4056 / BQ series)'],
            ['Enclosure',        'IP67 TPU/PC blend Â· rounded Â· no removable small parts Â· skin-safe'],
        ]),

        Paragraph('Firmware responsibilities', s['AH']),
        bullets([
            'Sample IMU at 50â€“100 Hz; run a tiny fall/impact classifier on-MCU.',
            'Run acoustic keyword/scream model locally; transmit only event labels (never WAV).',
            'Maintain geofence polygons pushed from cloud; alert on boundary exit.',
            'Heartbeat every 30â€“120 s: serial, battery, lat/lng, firmware version.',
            'On SOS / fall / distress: high-priority ingest with severity=critical.',
            'Deep sleep between samples â€” target 3â€“5 day battery life.',
        ], s),

        Paragraph('Prototype sequence', s['AH']),
        bullets([
            '<b>Weeks 1â€“2:</b> ESP32-S3 + BMI270 + USB power. Prove fall + button events into /api/ingest/telemetry.',
            '<b>Weeks 3â€“4:</b> Add GNSS and geofence firmware. Show live GPS in the parent dashboard.',
            '<b>Weeks 5â€“6:</b> Battery pack + enclosure mock. Measure sleep current vs alert burst.',
            '<b>Week 7+:</b> Swap in LTE-M for phone-independent coverage. Start 10-unit school pilot.',
        ], s),

        Paragraph('Compliance plan (not yet certified)', s['AH']),
        Paragraph(
            'Target: IP67, IEC 62115 toy-adjacent mechanical safety, battery UN38.3 for shipping, '
            'RF approvals (CE / FCC / local ETA), and a child-data policy with no raw media retention. '
            'Certify before paid school rollout.',
            s['AP'],
        ),
    ]
    doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)


if __name__ == '__main__':
    business_pdf()
    technical_pdf()
    print(f'âœ“ PDFs written to {OUT}')

