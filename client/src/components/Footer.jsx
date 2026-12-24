import { Link } from 'react-router-dom'
import { assets } from '../assets/assets'
const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL

const Footer = () => {
    return (
        <footer className="px-6 pt-8 md:px-16 lg:px-36 w-full text-gray-300">
            <div className="flex flex-col md:flex-row justify-between w-full gap-10 border-b border-gray-500 pb-10">
                <div className="md:max-w-96">
          <img src={assets.logo} alt="Quick Show" className="w-36 h-auto" />
                    <p className="mt-6 text-sm">
                        Browse the films showing now, choose a date and time, and pick your own seats.
                    </p>
                </div>
                <div className="flex-1 flex items-start md:justify-end gap-20 md:gap-40">
                    <div>
                        <h2 className="font-semibold mb-5">Explore</h2>
                        <ul className="text-sm space-y-2">
                            <li><Link to="/">Home</Link></li>
                            <li><Link to="/movies">Movies</Link></li>
                            <li><Link to="/favourites">Favourites</Link></li>
                            <li><Link to="/mybookings">My Bookings</Link></li>
                        </ul>
                    </div>
                    <div>
                        <h2 className="font-semibold mb-5">Help</h2>
                        <ul className="text-sm space-y-2">
                            <li><Link to="/refunds">Cancellations and refunds</Link></li>
                            <li><Link to="/terms">Terms</Link></li>
                            <li><Link to="/privacy">Privacy</Link></li>
                            {SUPPORT_EMAIL && <li><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></li>}
                        </ul>
                    </div>
                </div>
            </div>
            <p className="pt-4 text-center text-sm pb-5">
                Copyright {new Date().getFullYear()} © <a href="https://prebuiltui.com">PrebuiltUI</a>. All rights reserved.
            </p>
        </footer>
    )
}

export default Footer
