import { Link } from 'react-router-dom'
import { Calendar1Icon, Clock10Icon, ArrowRight } from 'lucide-react'
import { assets } from '../assets/assets'

const HeroSection = () => (
  <section
    className="flex min-h-screen w-full items-center bg-cover bg-top bg-no-repeat"
    style={{ backgroundImage: `url(${assets.heroBackground})` }}
  >
    <div className="mx-auto w-full max-w-7xl px-6 pt-20 pb-16 md:px-16 lg:px-36">
      <img src={assets.marvelLogo} alt="Marvel Studios" className="mb-6 h-auto w-auto max-w-xs object-contain md:max-w-sm" />

      <h1 className="max-w-3xl text-5xl font-bold text-white md:text-[70px] md:leading-tight">
        Guardians <br /> of the Galaxy
      </h1>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-gray-300">
        <span>Action | Adventure | Sci-Fi</span>
        <span className="flex items-center gap-2">
          <Calendar1Icon className="h-4 w-4" aria-hidden="true" /> 2014
        </span>
        <span className="flex items-center gap-2">
          <Clock10Icon className="h-4 w-4" aria-hidden="true" /> 2h 1m
        </span>
      </div>

      <p className="mt-4 max-w-md font-light text-gray-200">
        A brash space adventurer steals a mysterious orb and has to team up with four misfits to keep it from a
        villain who could destroy worlds with it.
      </p>

      <Link
        to="/movies"
        className="mt-6 inline-flex items-center gap-2 rounded-md bg-primary-button px-4 py-2 text-white transition hover:bg-primary-button-hover"
      >
        Explore Movies
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  </section>
)

export default HeroSection
