import { Link } from 'react-router-dom'

// Full-page message for empty, missing and not-yet-available states.
const Message = ({ title, children, linkTo = '/movies', linkText = 'Browse movies' }) => (
  <div className="mx-auto flex min-h-[80vh] max-w-lg flex-col items-center justify-center px-6 pt-24 pb-12 text-center">
    <h1 className="text-2xl font-semibold">{title}</h1>
    <p className="mt-3 text-gray-300">{children}</p>
    <Link
      to={linkTo}
      className="mt-6 rounded-full bg-primary-button px-6 py-2.5 text-sm font-medium text-white transition hover:bg-primary-button-hover"
    >
      {linkText}
    </Link>
  </div>
)

export default Message
