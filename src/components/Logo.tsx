interface WordmarkProps { color?: string; className?: string; strokeWidth?: number; subtitle?: string; showBar?: boolean }
export function MelWordmark({color='currentColor',className,subtitle,showBar}:WordmarkProps) {
 return <svg viewBox={subtitle?'0 0 310 112':'0 0 310 78'} className={className} role="img" aria-label="45rep.">
 <text x="2" y="61" fill={color} fontFamily="Arial Rounded MT Bold, Manrope, system-ui, sans-serif" fontWeight="950" fontSize="76" letterSpacing="-6">45rep</text>
 <circle cx="286" cy="55" r="10" fill="#D4FF00"/>
 {subtitle && <text x="4" y="91" fill={color} fontSize="15" fontWeight="700" letterSpacing="3">{subtitle}</text>}
 {showBar && <rect x="4" y="100" width="48" height="5" rx="2.5" fill="#D4FF00"/>}</svg>;
}
interface MarkProps {className?:string;color?:string;strokeWidth?:number}
export function MelMark({className,color='currentColor'}:MarkProps){return <svg viewBox="0 0 120 90" className={className} aria-label="45"><text x="60" y="68" textAnchor="middle" fill={color} fontFamily="Arial Rounded MT Bold,Manrope,system-ui,sans-serif" fontSize="78" fontWeight="950" letterSpacing="-6">45</text></svg>}
interface IconProps {size?:number;variant?:'dark'|'accent'|'light';className?:string}
export function MelIcon({size=40,variant='dark',className}:IconProps){return <svg width={size} height={size} viewBox="0 0 200 200" className={className}><rect width="200" height="200" rx="46" fill={variant==='dark'?'#111111':variant==='accent'?'#D4FF00':'#ffffff'}/><text x="97" y="132" textAnchor="middle" fontFamily="Arial Rounded MT Bold,Manrope,system-ui,sans-serif" fontSize="112" fontWeight="950" letterSpacing="-8" fill={variant==='dark'?'#fff':'#111'}>45</text><circle cx="163" cy="146" r="9" fill={variant==='accent'?'#111':'#D4FF00'}/></svg>}
