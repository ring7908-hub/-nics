/* main.js — 메인(index.html) 전용 동작
   비전 글자 채움 → 사진 확대 → 꽉 찬 자리에서 3대 목표(화면 고정, 01 → 02 → 03) → 핵심기능 슬라이드 → 영상 → 새소식 */
(function () {
    'use strict'

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // 고정 연출은 넓은 화면에서만. 좁으면 CSS 가 위에서 아래로 쌓는다 (main.css 1024px)
    var wideQuery = window.matchMedia('(min-width: 1025px)')

    if (!reduceMotion) document.documentElement.classList.add('js_motion')

    function clamp(value, min, max) { return Math.min(Math.max(value, min), max) }
    function pad2(n) { return (n < 10 ? '0' : '') + n }

    /* ───────────────────────────────────────────────
       스크롤에 묶인 것들 — 한 프레임에 한 번만 계산한다
       ─────────────────────────────────────────────── */
    var scrollJobs = []
    var ticking = false

    function runScrollJobs() {
        ticking = false
        scrollJobs.forEach(function (job) { job() })
    }

    function onScroll() {
        if (ticking) return
        ticking = true
        window.requestAnimationFrame(runScrollJobs)
    }

    /* 헤더 — 조금이라도 스크롤하면 흰 바탕, 사진이 꽉 찬 3대 목표에서는 다시 투명 · 맨 위로 버튼 */
    function initHeader() {
        var header = document.getElementById('header')
        var visual = document.querySelector('.sec_visual')
        var goal = document.querySelector('[data-goal]')
        var btnTop = document.querySelector('.btn_top')
        var footer = document.getElementById('footer')
        var gnb = document.getElementById('gnb')
        if (!header || !visual) return

        // 메뉴판은 흰 바탕이라 펼친 동안에는 투명한 자리에서도 헤더를 흰색으로 둔다
        function isMenuOpen() {
            if (header.classList.contains('is_srch_open')) return true
            if (!gnb) return false
            return gnb.classList.contains('is_open') || (wideQuery.matches && !!gnb.querySelector('[data-gnb-menu].is_open'))
        }

        scrollJobs.push(function () {
            var goalRect = goal && goal.getBoundingClientRect()
            // 화면이 고정된 동안만 투명. 섹션이 밀려 올라가거나(끝) 고정하지 않는 좁은 화면에서는 글이 헤더 밑을 지나가 겹친다
            var onGoal = wideQuery.matches && !!goalRect && goalRect.top < 1 && goalRect.bottom > window.innerHeight - 1
            header.classList.toggle('is_fixed', isMenuOpen() || (window.scrollY > 0 && !onGoal))
            if (btnTop) {
                btnTop.classList.toggle('is_show', window.scrollY > visual.offsetHeight / 2)
                // 푸터가 올라온 만큼 올려서, 화면 아래와 같은 간격(bottom 값)으로 푸터 위에 멈춘다 — 푸터를 덮지 않게
                var footerTop = footer ? footer.getBoundingClientRect().top : window.innerHeight
                var lift = Math.max(0, window.innerHeight - footerTop)
                btnTop.style.setProperty('--lift', lift + 'px')
            }
        })

        // 여닫기는 common.js 가 클래스로 한다. 스크롤 없이도 헤더 색이 따라가게 지켜본다
        var observer = new MutationObserver(onScroll)
        observer.observe(header, { attributes: true, attributeFilter: ['class'] })
        if (gnb) observer.observe(gnb, { attributes: true, attributeFilter: ['class'], subtree: true })

        if (btnTop) {
            btnTop.addEventListener('click', function (event) {
                event.preventDefault()
                window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
                // 위로 올린 뒤 키보드 사용자가 처음부터 다시 움직일 수 있게
                var skip = document.querySelector('#u_skip a')
                if (skip) skip.focus({ preventScroll: true })
            })
        }
    }

    /* ───────────────────────────────────────────────
       비주얼 카피 — 처음 뜰 때 한 글자씩 물결치듯 올라온다
       글자를 span 으로 쪼개면 화면낭독기가 한 글자씩 읽으므로,
       원래 문장은 sr_only 로 남기고 쪼갠 글자는 aria-hidden 으로 감춘다
       ─────────────────────────────────────────────── */
    function initVisualText() {
        var title = document.querySelector('.tit_visual')
        if (!title || reduceMotion) return

        var label = document.createElement('span')
        label.className = 'sr_only'
        // 줄바꿈(<br>)은 글자가 없어 그대로 두면 두 줄이 붙어 읽힌다. 띄어쓰기로 바꾼다
        label.textContent = Array.prototype.map.call(title.childNodes, function (node) {
            return node.nodeName === 'BR' ? ' ' : node.textContent
        }).join('').replace(/\s+/g, ' ').trim()
        var wave = document.createElement('span')
        wave.className = 'wave'
        wave.setAttribute('aria-hidden', 'true')

        var index = 0
        Array.prototype.slice.call(title.childNodes).forEach(function (node) {
            if (node.nodeName === 'BR') {
                wave.appendChild(document.createElement('br'))
                return
            }
            Array.prototype.forEach.call(node.textContent, function (ch) {
                var span = document.createElement('span')
                span.className = 'char'
                span.textContent = ch === ' ' ? '\u00a0' : ch
                span.style.setProperty('--i', index++)
                wave.appendChild(span)
            })
        })

        title.textContent = ''
        title.appendChild(label)
        title.appendChild(wave)
        // 바로가기가 카피 뒤에 나오도록 글자 수를 비주얼 전체에 알린다
        var section = document.querySelector('.sec_visual')
        section.style.setProperty('--count', index)
        // 다음 프레임에 켜야 처음 상태(아래 · 투명)에서 출발한다
        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () { section.classList.add('is_loaded') })
        })
    }

    /* ───────────────────────────────────────────────
       비주얼 위젯 — 접기 · 팝업존 자동 넘김
       ─────────────────────────────────────────────── */
    function initWidget() {
        var area = document.querySelector('.widget_area')
        if (!area) return
        var btnFold = area.querySelector('.btn_fold')
        var label = btnFold.querySelector('.sr_only')

        btnFold.addEventListener('click', function () {
            var open = btnFold.getAttribute('aria-expanded') !== 'true'
            btnFold.setAttribute('aria-expanded', String(open))
            area.classList.toggle('is_folded', !open)
            label.textContent = open ? '위젯 접기' : '위젯 펼치기'
        })
    }

    function initPopupZone() {
        var zone = document.querySelector('[data-popup-zone]')
        if (!zone || !window.Swiper) return
        var current = zone.querySelector('.count .current')
        var total = zone.querySelector('.count .total')
        var title = zone.querySelector('.popup_tit')
        var btnPause = zone.querySelector('.btn_pause')
        // 사용자가 정지를 누르면 마우스 · 초점이 나가도 다시 돌지 않는다
        var stoppedByUser = reduceMotion

        var count = zone.querySelectorAll('.popup_list > li').length
        var shown = 0
        total.textContent = count

        function changeTitle(index, text) {
            // 끝에서 처음으로 도는 것도 '다음' 이라 번호 크기만 비교하지 않는다
            var isPrev = count > 2 && (index - shown + count) % count === count - 1
            shown = index
            var before = title.querySelector('.txt:not(.is_out)')
            if (reduceMotion) {
                before.textContent = text
                return
            }
            // 빠르게 여러 번 넘기면 아직 나가는 중인 제목이 쌓인다
            title.querySelectorAll('.is_out').forEach(function (el) { el.remove() })
            title.classList.toggle('is_prev', isPrev)
            before.className = 'txt is_out'
            before.setAttribute('aria-hidden', 'true')
            before.addEventListener('animationend', function () { before.remove() })
            var after = document.createElement('span')
            after.className = 'txt is_in'
            after.textContent = text
            title.appendChild(after)
        }

        var swiper = new window.Swiper(zone.querySelector('.group_popup'), {
            loop: true,
            // 제목이 위아래로 움직이므로 이미지는 제자리에서 바꾼다. crossFade 를 켜면 두 장이 함께 옅어져 중간에 바탕색이 비친다
            effect: 'fade',
            fadeEffect: { crossFade: false },
            speed: reduceMotion ? 0 : 600,
            autoplay: reduceMotion ? false : { delay: 5000, disableOnInteraction: false, pauseOnMouseEnter: true },
            navigation: { prevEl: zone.querySelector('.btn_prev'), nextEl: zone.querySelector('.btn_next') },
            // 목록 의미를 살리고(slideRole), 링크 이름을 가리는 '1 / 4' 라벨과 자체 알림은 끈다 — 제목 줄이 알린다
            a11y: { slideRole: 'listitem', slideLabelMessage: null, wrapperLiveRegion: false, prevSlideMessage: '이전 팝업', nextSlideMessage: '다음 팝업' },
            on: {
                slideChange: function (sw) {
                    current.textContent = sw.realIndex + 1
                    if (sw.realIndex !== shown) changeTitle(sw.realIndex, sw.slides[sw.activeIndex].dataset.title || '')
                }
            }
        })

        function setPaused(paused) {
            stoppedByUser = paused
            btnPause.setAttribute('aria-pressed', String(paused))
            btnPause.querySelector('.sr_only').textContent = paused ? '자동 넘김 시작' : '자동 넘김 정지'
            if (!swiper.autoplay) return
            if (paused) swiper.autoplay.stop()
            else swiper.autoplay.start()
        }

        btnPause.addEventListener('click', function () { setPaused(!stoppedByUser) })

        // 키보드로 읽는 동안 넘어가지 않게 (마우스는 pauseOnMouseEnter 가 맡는다)
        zone.addEventListener('focusin', function () { if (swiper.autoplay) swiper.autoplay.stop() })
        zone.addEventListener('focusout', function (event) {
            if (!zone.contains(event.relatedTarget) && !stoppedByUser && swiper.autoplay) swiper.autoplay.start()
        })

        if (reduceMotion) setPaused(true)
    }

    /* ───────────────────────────────────────────────
       비전 — 첫 줄이 다 채워지면 이어서 둘째 줄이 채워지고, 아래 사진이 화면 가득 커진다
       커진 사진은 3대 목표 첫 배경과 같은 사진이라 그대로 이어진다
       ─────────────────────────────────────────────── */
    function initVision() {
        var lines = Array.prototype.slice.call(document.querySelectorAll('.tit_vision [data-fill]'))
        var scene = document.querySelector('[data-vision-scene]')
        var img = scene && scene.querySelector('.vision_img')

        if (reduceMotion) {
            if (img) img.style.setProperty('--p', 1)
            return
        }

        scrollJobs.push(function () {
            var vh = window.innerHeight
            if (lines.length) {
                // 한 문장이라 줄 너비를 이어 붙인 길이로 채운다. 첫 줄이 화면 85% 지점에 들어오면 시작해 40% 지점에서 끝난다
                var widths = lines.map(function (line) { return line.offsetWidth })
                var sum = widths.reduce(function (a, b) { return a + b }, 0)
                var filled = clamp((vh * 0.85 - lines[0].getBoundingClientRect().top) / (vh * 0.45), 0, 1) * sum
                lines.forEach(function (line, i) {
                    line.style.setProperty('--fill', (clamp(filled / widths[i], 0, 1) * 100).toFixed(1) + '%')
                    filled -= widths[i]
                })
            }

            if (!img) return
            if (!wideQuery.matches) {
                img.style.removeProperty('--p')
                return
            }
            // 고정된 100vh 동안 커진다. 다 커지는 순간 3대 목표가 같은 자리에 고정된다
            var rect = scene.getBoundingClientRect()
            var p = clamp(-rect.top / vh, 0, 1)
            img.style.setProperty('--p', p.toFixed(4))
        })
    }

    /* ───────────────────────────────────────────────
       3대 목표 — 화면을 고정한 채 스크롤로 01 → 02 → 03
       썸네일 탭을 누르면 그 목표 자리로 스크롤한다
       ─────────────────────────────────────────────── */
    function initGoal() {
        var section = document.querySelector('[data-goal]')
        if (!section) return
        var sticky = section.querySelector('.goal_sticky')
        var bgs = section.querySelectorAll('.goal_bg .bg')
        var num = section.querySelector('.goal_num')
        var label = section.querySelector('.txt_box .label')
        var tabs = Array.prototype.slice.call(section.querySelectorAll('[role="tab"]'))
        var panels = tabs.map(function (tab) { return document.getElementById(tab.getAttribute('aria-controls')) })
        var step = 0
        // 목표가 시작하는 자리(고정 구간에 대한 비율). 01 은 유리 패널이 열리는 시간까지 있어 더 길게 둔다
        var starts = [0, 0.45, 0.725]
        // 빨리 내려도 목표를 건너뛰지 않게 하나씩 넘기고, 넘긴 뒤 잠깐은 붙잡아 둔다. 스크롤 자체는 막지 않는다
        var introTime = 2000 // 01 — 유리 패널과 글이 다 들어올 때까지
        var stepTime = 1000
        var holdTimer = 0

        function release() {
            clearTimeout(holdTimer)
            holdTimer = 0
        }

        function hold(time) {
            release()
            if (reduceMotion) return
            // 붙잡은 동안 내려간 자리의 목표를 뒤따라간다
            holdTimer = setTimeout(function () {
                holdTimer = 0
                sync()
            }, time)
        }

        function select(next, moveFocus) {
            if (next === step) return
            step = next
            sticky.dataset.step = step + 1
            // 지난 배경은 끄지 않고 그 위에 다음 배경을 얹는다. 둘을 엇갈려 바꾸면 중간에 뒤(비전 사진 · 흰 바탕)가 비쳐 가로줄이 생긴다
            bgs.forEach(function (bg, i) { bg.classList.toggle('is_active', i <= step) })
            num.textContent = pad2(step + 1)
            // 라벨(Goals)은 패널 밖에 하나뿐이라 패널처럼 다시 보일 때 저절로 돌지 않는다. 애니메이션을 한 번 끊었다 다시 건다
            label.style.animation = 'none'
            void label.offsetWidth
            label.style.animation = ''
            tabs.forEach(function (tab, i) {
                var on = i === step
                tab.setAttribute('aria-selected', String(on))
                tab.tabIndex = on ? 0 : -1
                panels[i].hidden = !on
                panels[i].classList.toggle('is_active', on)
            })
            if (moveFocus) tabs[step].focus()
        }

        // 섹션 안에서 목표 하나가 차지하는 스크롤 거리
        function stepTop(i) {
            var distance = section.offsetHeight - window.innerHeight
            return section.offsetTop + Math.ceil(distance * starts[i]) + 1
        }

        function goTo(i, moveFocus) {
            // 화면은 고정돼 있어 스크롤 위치만 바로 옮긴다. 부드럽게 스크롤하면 사이 목표(01 → 03 이면 02)를 거쳐 간다
            if (wideQuery.matches) window.scrollTo({ top: stepTop(i), behavior: 'auto' })
            release()
            select(i, moveFocus)
        }

        tabs.forEach(function (tab, i) {
            tab.addEventListener('click', function () { goTo(i, false) })
        })

        section.querySelector('[role="tablist"]').addEventListener('keydown', function (event) {
            var keyMap = { ArrowDown: step + 1, ArrowRight: step + 1, ArrowUp: step - 1, ArrowLeft: step - 1, Home: 0, End: tabs.length - 1 }
            if (!(event.key in keyMap)) return
            event.preventDefault()
            goTo((keyMap[event.key] + tabs.length) % tabs.length, true)
        })

        // 아직 뜨기 전에 키보드로 들어오면 보이는 자리로 옮긴다
        section.addEventListener('focusin', function () {
            if (!section.classList.contains('is_show')) window.scrollTo({ top: stepTop(step), behavior: 'auto' })
        })

        function sync() {
            var rect = section.getBoundingClientRect()
            var isShow = !wideQuery.matches || rect.top < 1
            var isEntered = isShow && !section.classList.contains('is_show')
            // 비전 사진이 꽉 차 화면에 고정되는 순간 내용을 띄운다
            section.classList.toggle('is_show', isShow)
            if (!isShow || !wideQuery.matches) release()
            if (!wideQuery.matches) return
            if (isEntered) hold(introTime)
            if (holdTimer) return
            var progress = clamp(-rect.top / (rect.height - window.innerHeight), 0, 1)
            var target = 0
            starts.forEach(function (start, i) { if (progress >= start) target = i })
            if (target === step) return
            select(reduceMotion ? target : step + (target > step ? 1 : -1), false)
            hold(stepTime)
        }
        scrollJobs.push(sync)
    }

    /* ───────────────────────────────────────────────
       핵심기능 — 카드 한 장씩 넘기고 끝에서 처음으로 돈다. 카운터 · 버튼 · 진행 막대를 같이 맞춘다
       ─────────────────────────────────────────────── */
    function initFunction() {
        var section = document.querySelector('[data-function-slider]')
        if (!section || !window.Swiper) return
        var current = section.querySelector('.count .current')
        var total = section.querySelector('.count .total')
        var bar = section.querySelector('.progress_box .bar')
        var list = section.querySelector('.lst_function')
        var cards = Array.prototype.slice.call(list.children)
        var count = cards.length

        total.textContent = pad2(count)

        // 넓은 화면은 세 장 옆에 다음 카드가 비친다. 여섯 장만으로는 Swiper 가 미리 이어 붙일 여분이 없어 04 부터 그 자리가 빈다
        cards.forEach(function (card) {
            var copy = card.cloneNode(true)
            copy.removeAttribute('data-reveal')
            copy.setAttribute('aria-hidden', 'true')
            copy.querySelector('a').setAttribute('tabindex', '-1')
            list.appendChild(copy)
        })

        // 카드 사이 간격은 토큰(--gap-24)을 px 로 바꿔 넘긴다
        function gapPx() {
            var rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
            return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gap-24')) * rem
        }

        // 지금 보이는 첫 칸부터 3단 · 2단 · 1단. 지나간 카드는 3단에 둔다
        function update(sw) {
            sw.slides.forEach(function (slide, i) {
                slide.setAttribute('data-level', String(clamp(3 - (i - sw.activeIndex), 1, 3)))
            })
            var number = sw.realIndex % count + 1
            current.textContent = pad2(number)
            bar.style.width = (number / count * 100) + '%'
        }

        new window.Swiper(section.querySelector('.slide_wrap'), {
            slidesPerView: 'auto',
            spaceBetween: gapPx(),
            loop: true,
            loopAdditionalSlides: 2,
            speed: reduceMotion ? 0 : 800,
            grabCursor: true,
            watchSlidesProgress: true,
            navigation: { prevEl: section.querySelector('.btn_prev'), nextEl: section.querySelector('.btn_next') },
            a11y: { slideRole: 'listitem', slideLabelMessage: null, wrapperLiveRegion: false, prevSlideMessage: '이전 기능', nextSlideMessage: '다음 기능' },
            on: { init: update, slideChange: update, loopFix: update }
        })
    }

    /* ───────────────────────────────────────────────
       영상 — 재생목록에서 고르면 큰 화면 · 제목이 바뀐다
       ─────────────────────────────────────────────── */
    function initVideo() {
        var section = document.querySelector('[data-video]')
        if (!section) return
        var buttons = Array.prototype.slice.call(section.querySelectorAll('.lst_playlist button'))
        var poster = section.querySelector('.player_area .poster')
        var playTit = section.querySelector('.play_tit')
        var caption = section.querySelector('.video_caption')

        buttons.forEach(function (button) {
            button.addEventListener('click', function () {
                buttons.forEach(function (b) { b.removeAttribute('aria-current') })
                button.setAttribute('aria-current', 'true')
                var tit = button.querySelector('.tit').textContent
                poster.src = button.dataset.poster
                playTit.textContent = tit
                caption.textContent = tit
            })
        })
    }

    /* ───────────────────────────────────────────────
       새소식 탭 — 패널 하나를 탭이 나눠 쓴다
       ─────────────────────────────────────────────── */
    function initNewsTab() {
        var box = document.querySelector('[data-news-tab]')
        if (!box) return
        var tabs = Array.prototype.slice.call(box.querySelectorAll('[role="tab"]'))
        var panel = box.querySelector('[role="tabpanel"]')
        var list = box.querySelector('[role="tablist"]')

        function updateFade() {
            var max = list.scrollWidth - list.clientWidth
            list.classList.toggle('is_fade_start', max > 1 && list.scrollLeft > 1)
            list.classList.toggle('is_fade_end', max > 1 && list.scrollLeft < max - 1)
        }

        // scrollIntoView 는 페이지까지 같이 움직여서 목록만 민다
        function center(tab, smooth) {
            var left = tab.offsetLeft - list.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2
            list.scrollTo({ left: left, behavior: smooth && !reduceMotion ? 'smooth' : 'auto' })
        }

        list.addEventListener('scroll', updateFade, { passive: true })
        if ('ResizeObserver' in window) {
            // 웹폰트가 늦게 붙으면 탭 폭이 나중에 정해져서 탭도 같이 본다
            var observer = new ResizeObserver(updateFade)
            observer.observe(list)
            tabs.forEach(function (tab) { observer.observe(tab) })
        }

        function select(tab, moveFocus) {
            tabs.forEach(function (t) {
                var on = t === tab
                t.setAttribute('aria-selected', String(on))
                t.tabIndex = on ? 0 : -1
            })
            panel.setAttribute('aria-labelledby', tab.id)
            center(tab, true)
            if (moveFocus) tab.focus()
            // [전달] 여기서 분류(tab.textContent)에 맞는 글을 불러와 목록을 다시 그린다
        }

        tabs.forEach(function (tab) {
            tab.addEventListener('click', function () { select(tab, false) })
        })

        box.querySelector('[role="tablist"]').addEventListener('keydown', function (event) {
            var i = tabs.indexOf(document.activeElement)
            var keyMap = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }
            if (i < 0 || !(event.key in keyMap)) return
            event.preventDefault()
            select(tabs[(keyMap[event.key] + tabs.length) % tabs.length], true)
        })
    }

    /* ───────────────────────────────────────────────
       푸터 관련 기관 — 하나만 열린다. 바깥을 누르거나 ESC 면 닫힌다
       ─────────────────────────────────────────────── */
    function initFamily() {
        var buttons = Array.prototype.slice.call(document.querySelectorAll('.btn_family'))

        function setOpen(button, open) {
            button.setAttribute('aria-expanded', String(open))
            document.getElementById(button.getAttribute('aria-controls')).hidden = !open
        }

        buttons.forEach(function (button) {
            button.addEventListener('click', function () {
                var open = button.getAttribute('aria-expanded') !== 'true'
                buttons.forEach(function (b) { setOpen(b, false) })
                setOpen(button, open)
            })
        })

        document.addEventListener('click', function (event) {
            if (event.target.closest('.family_box')) return
            buttons.forEach(function (b) { setOpen(b, false) })
        })

        document.addEventListener('keydown', function (event) {
            if (event.key !== 'Escape') return
            var opened = buttons.filter(function (b) { return b.getAttribute('aria-expanded') === 'true' })
            opened.forEach(function (b) { setOpen(b, false); b.focus() })
        })
    }

    /* 스크롤하면 아래에서 올라온다 */
    function initReveal() {
        var targets = document.querySelectorAll('[data-reveal]')
        if (reduceMotion || !('IntersectionObserver' in window)) {
            targets.forEach(function (el) { el.classList.add('is_revealed') })
            return
        }
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return
                entry.target.classList.add('is_revealed')
                observer.unobserve(entry.target)
            })
        }, { rootMargin: '0px 0px -10% 0px' })
        targets.forEach(function (el) { observer.observe(el) })
    }

    function init() {
        initHeader()
        initVisualText()
        initWidget()
        initPopupZone()
        initVision()
        initGoal()
        initFunction()
        initVideo()
        initNewsTab()
        initFamily()
        initReveal()
        window.addEventListener('scroll', onScroll, { passive: true })
        window.addEventListener('resize', onScroll)
        runScrollJobs()
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
    else init()
})()
