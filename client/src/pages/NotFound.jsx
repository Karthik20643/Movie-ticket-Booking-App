import Message from '../components/Message'

const NotFound = () => (
  <Message title="Page not found" linkTo="/" linkText="Go to Home">
    The page you asked for does not exist.
  </Message>
)

export default NotFound
