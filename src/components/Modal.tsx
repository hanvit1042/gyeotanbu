import {useEffect,useRef} from 'react'
import type {ReactNode} from 'react'
import Icon from './Icon'
export function Modal({title,children,close}:{title:string;children:ReactNode;close:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const el=ref.current
    const returnFocus=document.activeElement as HTMLElement
    el?.showModal()
    const old=document.body.style.overflow
    document.body.style.overflow='hidden'
    return ()=>{document.body.style.overflow=old;el?.close();returnFocus?.focus()}
  },[])
  return <dialog className="app-modal" ref={ref} aria-labelledby="dialog-title"
    onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="modal-inner"><div className="modal-heading"><h2 id="dialog-title">{title}</h2>
      <button className="icon-button" onClick={close} aria-label="닫기"><Icon name="close"/></button>
    </div>{children}</div>
  </dialog>
}
