const video = document.querySelector('video')
const nav = document.querySelector('nav')
const start = document.getElementById('start')
const exhibit = document.getElementById('exhibit')
const speed = document.getElementById('speed')
const quality = document.getElementById('quality')
const issue = document.getElementById('issue')
const action = document.getElementById('try')
const two = x => String(x).padStart(2, '0')
let active = -1
let pending = null
let opener = null
const source = matchMedia('(max-width: 800px), (max-height: 500px) and (pointer:coarse)').matches || navigator.connection?.saveData ? 'mobile' : 'film'
quality.value = source
video.controls = false
start.hidden = false
const [mobile, film] = video.querySelectorAll('source')
const media = {mobile: mobile.src, film: film.src}
const pages = new URL(film.src).hostname === 'raw.githubusercontent.com'
const alternate = pages ? new URL('.',film.src).href : 'https://raw.githubusercontent.com/Xiong-z-x/e100/main/'
video.src = media[source]
let watchdog
let retries = 0
let resumeOnError = false
function stopTimer() {
  clearTimeout(watchdog)
  watchdog = null
}
function checkLoading() {
  stopTimer()
  if (!exhibit.open && !video.paused)
    watchdog = setTimeout(() => {
      if (!video.paused && video.readyState < 3 && !exhibit.open) failover()
    }, 8500)
}
function failover() {
  stopTimer()
  if (retries >= 2) {
    issue.hidden = false
    return
  }
  retries++
  // Keep playback on the exhibit's own host when the external HD source stalls.
  let next
  if (pages && quality.value === 'film') {
    quality.value = 'mobile'
    next = mobile.src
  } else {
    const primary = media[quality.value]
    next = video.src === primary ? alternate + quality.value + '.mp4?v=5' : primary
  }
  switchSource(resumeOnError && !exhibit.open, next)
}

function follow() {
  const t = pending ?? video.currentTime
  let i = chapters.length - 1
  while (i > 0 && chapters[i][0] > t + .001) i--
  const [time, , hash, label] = chapters[i]
  if (active !== i) {
    active = i
    Array.from(nav.children).forEach((button, k) => button.setAttribute('aria-current', String(i === k)))
    if (nav.parentElement.scrollHeight > nav.parentElement.clientHeight) {
      const item = nav.children[i].getBoundingClientRect()
      const panel = nav.parentElement.getBoundingClientRect()
      if (item.bottom > panel.bottom || item.top < panel.top)
        nav.parentElement.scrollTop += item.top - panel.top - panel.height / 3
    }
    action.hash = hash ? '3d-' + hash : '3d'
    action.firstElementChild.textContent = label
    document.getElementById('count').textContent = two(i + 1) + ' / ' + two(chapters.length)
  }
  const end = chapters[i + 1]?.[0] ?? 276
  nav.children[i].style.setProperty('--progress', Math.max(0, Math.min(1, (t - time) / (end - time))))
}

function play() {
  if (exhibit.open) return
  start.hidden = true
  video.controls = true
  const current = video.src
  resumeOnError = true
  video.play().catch(error => {
    if (video.src !== current || video.error) return
    if (error.name === 'NotAllowedError') return
    if (error.name !== 'AbortError') issue.hidden = false
  })
}
function seek(time) {
  if (video.readyState) {
    pending = null
    video.currentTime = time
  } else {
    pending = time
  }
  follow()
}
function switchSource(resume, next = media[quality.value]) {
  const t = pending ?? video.currentTime
  issue.hidden = true
  resumeOnError = resume
  video.src = next
  if (t > 0) {
    pending = t
    video.preload = 'metadata'
  }
  video.defaultPlaybackRate = Number(speed.value)
  video.playbackRate = video.defaultPlaybackRate
  if (resume) play()
}
quality.onchange = () => {
  retries = 0
  switchSource(!video.paused)
}
speed.onchange = () => { video.defaultPlaybackRate = video.playbackRate = Number(speed.value) }
video.onratechange = () => {
  if (!video.readyState) return
  const value = video.playbackRate
  if (![...speed.options].some(o => +o.value === value)) speed.add(new Option(value + '×', String(value)))
  speed.value = String(value)
}
video.onloadedmetadata = () => {
  if (pending !== null) seek(pending)
  video.playbackRate = video.defaultPlaybackRate
  follow()
}
video.ontimeupdate = video.onseeked = follow
video.onerror = failover
video.onwaiting = checkLoading
video.onprogress = () => {if (watchdog && video.readyState < 3) checkLoading()}
video.onplaying = () => {stopTimer(); retries = 0; issue.hidden = true}
video.onpause = () => {stopTimer(); if (!video.error) resumeOnError = false}
video.onplay = () => {
  if (exhibit.open) return video.pause()
  resumeOnError = true
  checkLoading()
}
document.getElementById('reload').onclick = () => {
  retries = 0
  switchSource(true)
}
start.onclick = play
video.onclick = () => {if (!video.controls) play()}

chapters.forEach(([time, title]) => {
  const item = document.createElement('button')
  const label = document.createElement('span')
  label.textContent = two(Math.floor(time / 60)) + ':' + two(Math.floor(time % 60))
  item.append(label, title)
  item.onclick = () => {
    seek(time)
    play()
    const bounds = video.getBoundingClientRect()
    if (bounds.top < 0 || bounds.bottom > innerHeight) video.scrollIntoView({block:'start'})
  }
  nav.appendChild(item)
})
follow()

// The film stays mounted so returning from a lesson never resets the playhead.
const entries = new Set(['#3d', '#3d-uart', ...chapters.map(row => '#3d-' + row[2])])
function updateLab() {
  const key = location.hash
  if (!entries.has(key)) {
    if (exhibit.open) {
      exhibit.close()
      exhibit.querySelector('iframe')?.remove()
      opener?.focus({preventScroll:true})
    }
    return
  }
  video.pause()
  if (exhibit.open) return
  exhibit.classList.add('loading')
  exhibit.querySelector('.wait').firstChild.textContent = '正在载入交互展台…'
  exhibit.showModal()
  const frame = document.createElement('iframe')
  frame.title = '天异创新 E100 交互展台'
  frame.allowFullscreen = true
  frame.src = 'lab/?v=5' + (key === '#3d' ? '' : '#' + key.slice(4))
  frame.onload = () => {
    if (!frame.isConnected) return
    if (!frame.contentDocument?.getElementById('stage')) {
      exhibit.querySelector('.wait').firstChild.textContent = '展台加载失败，请返回后重试'
      return
    }
    exhibit.classList.remove('loading')
    frame.focus()
  }
  exhibit.appendChild(frame)
}
function closeLab() {
  if (history.state?.fromMovie) history.back()
  else {
    history.replaceState(null, '', location.pathname + location.search)
    updateLab()
  }
}
exhibit.oncancel = event => {event.preventDefault(); closeLab()}
document.querySelectorAll('main a').forEach(link => {
  link.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    opener = link
    history.pushState({fromMovie:true}, '', link.hash)
    updateLab()
  }
})
window.addEventListener('popstate', updateLab)
updateLab()
