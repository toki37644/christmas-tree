// The scene owns tap/drag detection. Only a completed tap may restore the overlay.
export function mountInterfaceToggle(room,button){
  const root=document.documentElement;
  function restore(){
    if(!root.classList.contains('ui-hidden'))return false;
    root.classList.remove('ui-hidden');
    return true;
  }
  button.onclick=()=>{
    room.focus({preventScroll:true});
    root.classList.add('ui-hidden');
  };
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&restore()){
      event.preventDefault();
      event.stopImmediatePropagation();
    }else if(event.key==='Tab')restore();
  },true);
  return restore;
}
