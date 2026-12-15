export function getMedicineImageStyle(source = {}) {
  const zoom = Number(source.imageZoom) || 1
  const positionX = Number(source.imagePositionX) || 0
  const positionY = Number(source.imagePositionY) || 0

  return {
    transform: `translate(${positionX}%, ${positionY}%) scale(${zoom})`,
    objectPosition: 'center',
  }
}
