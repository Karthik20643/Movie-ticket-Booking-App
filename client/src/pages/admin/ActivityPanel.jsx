import { formatDateTime } from '../../lib/format'
import { Table } from './parts'
import { useAdminQuery } from './useAdmin'

const ACTIONS = {
  'movie.create': 'Added a movie',
  'movie.update': 'Changed a movie',
  'show.create': 'Added shows',
  'show.update': 'Changed a show price',
  'show.cancel': 'Cancelled a show',
}

const COLUMNS = [
  { label: 'When', render: (entry) => formatDateTime(entry.createdAt, 'Asia/Kolkata') },
  { label: 'Who', render: (entry) => entry.adminId },
  { label: 'What', render: (entry) => ACTIONS[entry.action] ?? entry.action },
  { label: 'Details', render: (entry) => <code className="line-clamp-2 text-xs break-all">{JSON.stringify(entry.details)}</code> },
]

const ActivityPanel = () => {
  const query = useAdminQuery('/audit')
  return <Table query={query} rows={query.data?.entries} columns={COLUMNS} empty="Nothing has been changed yet." />
}

export default ActivityPanel
