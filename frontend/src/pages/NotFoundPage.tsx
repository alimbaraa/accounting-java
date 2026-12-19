import { Link } from 'react-router'
import { EmptyState } from '../components/Feedback'
import { useDocumentTitle } from '../lib/useDocumentTitle'

export default function NotFoundPage() {
  useDocumentTitle('Page not found')
  return (
    <EmptyState
      icon="search"
      title="Page not found"
      action={
        <Link to="/" className="btn btn-primary">
          Go to the dashboard
        </Link>
      }
    >
      The address may be mistyped, or the page has moved.
    </EmptyState>
  )
}
