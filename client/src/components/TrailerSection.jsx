import { lazy, Suspense, useState } from 'react'
import { PlayCircleIcon } from 'lucide-react'
import { homeTrailers, assets } from '../assets/assets'
import { fallbackTo } from '../lib/images'

// The player is large, so it is only downloaded when someone presses play.
const ReactPlayer = lazy(() => import('react-player'))

const TrailerSection = () => {
  const [current, setCurrent] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const trailer = homeTrailers[current]

  return (
    <section className="px-6 pb-16 md:px-16 lg:px-24 xl:px-44">
      <h2 className="mb-4 text-lg font-semibold text-white">Trailers</h2>

      <div className="mx-auto aspect-video w-full max-w-4xl overflow-hidden rounded-lg bg-zinc-900">
        {isPlaying ? (
          <Suspense fallback={<p role="status" className="p-6 text-gray-300">Loading the player…</p>}>
            <ReactPlayer key={trailer.videoUrl} src={trailer.videoUrl} playing controls width="100%" height="100%" />
          </Suspense>
        ) : (
          <button
            type="button"
            onClick={() => setIsPlaying(true)}
            aria-label={`Play trailer ${current + 1}`}
            className="relative h-full w-full cursor-pointer"
          >
            <img
              src={trailer.image}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
              onError={fallbackTo(assets.screenImage)}
            />
            <PlayCircleIcon className="absolute inset-0 m-auto h-16 w-16 rounded-full bg-black/60 text-white" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mx-auto mt-6 grid max-w-3xl grid-cols-4 gap-3 md:gap-8">
        {homeTrailers.map((item, index) => (
          <button
            key={item.videoUrl}
            type="button"
            onClick={() => {
              setCurrent(index)
              setIsPlaying(true)
            }}
            aria-label={`Play trailer ${index + 1}`}
            aria-current={index === current}
            className={`cursor-pointer overflow-hidden rounded-lg transition hover:brightness-110 ${
              index === current ? 'ring-2 ring-primary' : ''
            }`}
          >
            <img
              src={item.image}
              alt=""
              loading="lazy"
              className="h-16 w-full object-cover md:h-24"
              onError={fallbackTo(assets.screenImage)}
            />
          </button>
        ))}
      </div>
    </section>
  )
}

export default TrailerSection
