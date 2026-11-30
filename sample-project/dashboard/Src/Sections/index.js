// The sections in the order they appear, and the tabs if there are any.
// npm run new-section -- <name> adds to these lists; editing by hand is fine too.
// One page: leave `tabs` empty and give sections no meta.tab. Tabs: list them here and give each section a meta.tab.
import * as s1_summary from './s1_summary.jsx';
import * as s2_paid_by_month from './s2_paid_by_month.jsx';
import * as s3_detail_summary from './s3_detail_summary.jsx';
import * as s4_paid_by_type from './s4_paid_by_type.jsx';
import * as s5_lines_by_status from './s5_lines_by_status.jsx';

export const tabs = [
  { id: 'overview', label: 'Overview' },
  { id: 'detail', label: 'Detail' },
];

export default [

  s1_summary,
  s2_paid_by_month,

  s3_detail_summary,
  s4_paid_by_type,
  s5_lines_by_status,
];
