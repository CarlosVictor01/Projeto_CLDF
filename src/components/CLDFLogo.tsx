import logo from '../../icon/icon.jpg'

export function CLDFBadge({ login = false }: { login?: boolean }) {
  const size = login ? 56 : 52
  return (
    <img
      src={logo}
      alt="CLDF"
      width={size}
      height={size}
      className={`shrink-0 rounded-full bg-[#f3edd3] object-contain object-center p-1.5 ${
        login ? 'size-14 shadow-sm' : 'size-[52px] shadow-[0_2px_12px_rgba(0,0,0,0.18)]'
      }`}
    />
  )
}

const CLDFLogo = () => (
  <div className="flex min-w-0 items-center gap-3" aria-label="Câmara Legislativa do Distrito Federal">
    <CLDFBadge />
    <div className="hidden sm:block">
      <div style={{ fontFamily: "'Nunito', sans-serif", fontWeight: 800, fontSize: 13, color: 'white', letterSpacing: '0.04em', lineHeight: 1.2 }}>CÂMARA LEGISLATIVA</div>
      <div style={{ fontFamily: "'Nunito', sans-serif", fontWeight: 600, fontSize: 11, color: 'rgba(255,255,255,0.75)', letterSpacing: '0.06em' }}>DO DISTRITO FEDERAL</div>
    </div>
  </div>
)


export default CLDFLogo
