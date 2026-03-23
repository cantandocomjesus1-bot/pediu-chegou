import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

type Props = {
  storeLat: number
  storeLng: number
  customerLat: number
  customerLng: number
}

/** Mapa OSM (Leaflet) — loja e ponto de entrega */
export function DeliveryMap({
  storeLat,
  storeLng,
  customerLat,
  customerLng,
}: Props) {
  const elRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)

  useEffect(() => {
    if (!elRef.current) return
    const map = L.map(elRef.current, {
      scrollWheelZoom: false,
    }).setView([(storeLat + customerLat) / 2, (storeLng + customerLng) / 2], 13)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
      maxZoom: 19,
    }).addTo(map)

    const storeMarker = L.circleMarker([storeLat, storeLng], {
      radius: 10,
      color: '#ea1d2c',
      fillColor: '#ea1d2c',
      fillOpacity: 0.95,
      weight: 2,
    })
      .addTo(map)
      .bindTooltip('Loja', { permanent: false })

    const custMarker = L.circleMarker([customerLat, customerLng], {
      radius: 10,
      color: '#1d4ed8',
      fillColor: '#3b82f6',
      fillOpacity: 0.95,
      weight: 2,
    })
      .addTo(map)
      .bindTooltip('Entrega', { permanent: false })

    const g = L.featureGroup([storeMarker, custMarker])
    map.fitBounds(g.getBounds().pad(0.12))
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [storeLat, storeLng, customerLat, customerLng])

  return <div ref={elRef} className="delivery-map" role="img" aria-label="Mapa da rota" />
}
