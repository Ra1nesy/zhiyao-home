export type MascotState = 'idle' | 'breathing' | 'blinking' | 'happy' | 'studying' | 'sleeping'
export type MascotAsset = { src:string; animated?:boolean; still?:string }
export type MascotAssets = Partial<Record<MascotState, MascotAsset>>

const names: Record<MascotState,string> = {
  idle:'待机', breathing:'呼吸', blinking:'眨眼', happy:'开心', studying:'学习', sleeping:'睡觉',
}

export function Mascot({ state, animated, assets = {} }: {
  state: MascotState; animated:boolean; assets?:MascotAssets
}) {
  const asset=assets[state]??assets.idle
  const source=asset?.animated&&!animated?asset.still:asset?.src
  return <div className="mascot" data-state={state} data-animated={animated} role="img" aria-label={'小龙伙伴 · '+names[state]}>
    {source?<img src={source} alt="" draggable={false}/>
      :<span className="dragon-art" aria-hidden="true">
        <i className="tail"/><i className="wing left"/><i className="wing right"/>
        <i className="dragon-body"/><i className="foot left"/><i className="foot right"/>
        <i className="horn left"/><i className="horn right"/>
        <i className="dragon-head"><i className="eye left"/><i className="eye right"/><i className="cheek left"/><i className="cheek right"/><i className="mouth"/></i>
      </span>}
  </div>
}
