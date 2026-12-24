/* ═══════════════════════════════════════════════════════════════
   공통 스크립트 — 외부 라이브러리 의존성 없음
   페이지 맨 아래에서 <script src="assets/js/common.js"></script> 로 불러오세요.

   제공 기능
     · 모바일 GNB     data-gnb-toggle
     · GNB 2뎁스      data-gnb-menu
     · 통합검색       data-srch-toggle
   ═══════════════════════════════════════════════════════════════ */
(function (window, document) {
    'use strict'

    /* ───────────────────────────────────────────────
       스크롤 잠금
       팝업이 겹쳐 열려도 어긋나지 않도록 카운트로 관리합니다.
       ─────────────────────────────────────────────── */
    var lockCount = 0
    var savedStyle = null

    function lockScroll() {
        if (lockCount++ > 0) return

        var html = document.documentElement
        var body = document.body
        // 스크롤바가 사라지면서 생기는 가로 밀림을 padding 으로 보정합니다.
        var scrollbarWidth = window.innerWidth - html.clientWidth

        savedStyle = {
            htmlOverflow: html.style.overflow,
            htmlPaddingRight: html.style.paddingRight,
            bodyOverflow: body.style.overflow
        }

        // body 까지 hidden 으로 두면 body 가 스크롤 상자가 되어 position:sticky 가 풀린다 (메인 3대 목표)
        html.style.overflow = 'hidden'
        if (scrollbarWidth > 0) html.style.paddingRight = scrollbarWidth + 'px'
    }

    function unlockScroll() {
        if (lockCount === 0) return
        if (--lockCount > 0) return

        var html = document.documentElement
        var body = document.body

        html.style.overflow = savedStyle ? savedStyle.htmlOverflow : ''
        html.style.paddingRight = savedStyle ? savedStyle.htmlPaddingRight : ''
        body.style.overflow = savedStyle ? savedStyle.bodyOverflow : ''
        savedStyle = null
    }

    /* ───────────────────────────────────────────────
       포커스 가둠
       팝업이 열려 있는 동안 Tab 이 팝업 밖으로 나가지 않게 합니다.
       ─────────────────────────────────────────────── */
    var FOCUSABLE = [
        'a[href]',
        'button:not([disabled])',
        'input:not([disabled]):not([type="hidden"])',
        'select:not([disabled])',
        'textarea:not([disabled])',
        '[tabindex]:not([tabindex="-1"])'
    ].join(',')

    function getFocusables(container) {
        if (!container) return []
        return Array.prototype.filter.call(container.querySelectorAll(FOCUSABLE), function (el) {
            // 접힌 메뉴는 visibility 로만 숨겨서 offsetParent 가 남는다
            return el.offsetParent !== null && !el.hasAttribute('aria-hidden') && !el.closest('[inert]') && getComputedStyle(el).visibility !== 'hidden'
        })
    }

    function createFocusTrap(container, onEscape) {
        var previousActive = null

        function onKeydown(event) {
            if (event.key === 'Escape') {
                if (onEscape) onEscape()
                return
            }
            if (event.key !== 'Tab') return

            var list = getFocusables(container)
            if (!list.length) {
                event.preventDefault()
                container.focus()
                return
            }

            var first = list[0]
            var last = list[list.length - 1]
            var active = document.activeElement

            if (!container.contains(active)) {
                event.preventDefault()
                if (event.shiftKey) last.focus()
                else first.focus()
                return
            }
            if (event.shiftKey && active === first) {
                event.preventDefault()
                last.focus()
            } else if (!event.shiftKey && active === last) {
                event.preventDefault()
                first.focus()
            }
        }

        return {
            activate: function () {
                previousActive = document.activeElement
                document.addEventListener('keydown', onKeydown)
                var target = getFocusables(container)[0] || container
                if (target && target.focus) target.focus()
            },
            deactivate: function () {
                document.removeEventListener('keydown', onKeydown)
                var active = document.activeElement
                var movedAway = active && active !== document.body && !container.contains(active)
                // 이미 팝업 밖 다른 곳으로 포커스가 옮겨갔으면 되돌리지 않습니다.
                if (!movedAway && previousActive && previousActive.focus) previousActive.focus()
                previousActive = null
            }
        }
    }

    /* ───────────────────────────────────────────────
       모바일 GNB

         <button type="button" class="btn text ico_only ico_menu btn_gnb"
                 data-gnb-toggle="gnb" aria-controls="gnb" aria-expanded="false" title="메뉴 열기">메뉴</button>
         <nav id="gnb" class="gnb"> ... </nav>

       버튼은 CSS 로 1024px 이하에서만 보인다.
       열린 메뉴가 화면을 덮으므로 헤더 안에 초점을 가둡니다 —
       그때 화면에 보이는 것이 헤더 막대와 메뉴판뿐이기 때문입니다.
       ─────────────────────────────────────────────── */
    var gnbTrap = null
    // 1025 부터는 올리면 열리는 메뉴판, 그 아래는 누르면 펴지는 서랍 메뉴다
    var gnbWide = window.matchMedia('(min-width: 1025px)')

    function setGnbState(gnb, button, open) {
        gnb.classList.toggle('is_open', open)
        // 전체 화면 메뉴에 덮이는 로고 · 버튼을 CSS 가 숨길 수 있게 헤더에도 알린다
        var header = gnb.closest('#header')
        if (header) header.classList.toggle('is_gnb_open', open)
        // 서랍 뒤로 깔린 로고에 초점이 가지 않게
        var logo = header && header.querySelector('.logo_area')
        if (logo) logo.inert = open && !gnbWide.matches
        if (open && !gnbWide.matches) {
            // 지금 보는 메뉴를 펴 둔다. 메인처럼 해당 메뉴가 없으면 첫 메뉴
            var here = gnb.querySelector('[data-gnb-menu] [aria-current=page]')
            var first = here ? here.closest('[data-gnb-menu]') : gnb.querySelector('[data-gnb-menu]')
            if (first) setLnbState(first, true)
        }
        button.setAttribute('aria-expanded', String(open))
        button.classList.toggle('ico_menu', !open)
        button.classList.toggle('ico_close', open)
        button.setAttribute('title', open ? '메뉴 닫기' : '메뉴 열기')

        if (open) {
            lockScroll()
            gnbTrap = createFocusTrap(gnb.closest('#header') || gnb, function () {
                setGnbState(gnb, button, false)
            })
            gnbTrap.activate()
            return
        }

        unlockScroll()
        if (gnbTrap) {
            gnbTrap.deactivate()
            gnbTrap = null
        }
    }

    function initGnb() {
        document.addEventListener('click', function (event) {
            var button = event.target.closest('[data-gnb-toggle]')
            // 딤은 헤더의 ::after 라서 누르면 헤더 자신이 잡힌다
            if (!button && event.target.matches('#header.is_gnb_open')) button = event.target.querySelector('[data-gnb-toggle]')
            if (!button) return
            var gnb = document.getElementById(button.dataset.gnbToggle)
            if (!gnb) return
            event.preventDefault()
            setGnbState(gnb, button, !gnb.classList.contains('is_open'))
        })
    }

    /* ───────────────────────────────────────────────
       GNB 2뎁스 메뉴판

         <li data-gnb-menu>
             <a href="...">알림마당</a>
             <ul class="lnb"> ... </ul>
         </li>

       CSS :hover 로 열지 않습니다 — 터치에는 hover 가 없어 못 엽니다.
       여기서 상태(.is_open)를 붙입니다.
       마우스는 올리면 열리고, 키보드는 초점이 들어오면 열립니다.
       터치는 첫 탭이 열기, 열린 뒤의 탭이 이동입니다.
       1024 이하 서랍 메뉴에서는 1차를 누를 때마다 펴고 접습니다. 이동은 하위 메뉴로 합니다.
       ─────────────────────────────────────────────── */
    function closeAllLnb(except) {
        document.querySelectorAll('[data-gnb-menu].is_open').forEach(function (li) {
            if (li === except) return
            li.classList.remove('is_open')
            var link = li.querySelector(':scope > a')
            if (link) link.setAttribute('aria-expanded', 'false')
        })
        if (!except) syncLnbHeight()
    }

    // 배경판은 하나를 같이 쓴다. 열린 메뉴의 내용 높이를 재서 CSS(--lnb-h)에 넘긴다. 높이 auto 로는 트랜지션이 걸리지 않는다
    function syncLnbHeight() {
        var list = document.querySelector('.gnb > ul')
        if (!list) return
        var panel = list.querySelector(':scope > .is_open > .lnb_panel')
        var height = 0
        if (panel) {
            Array.prototype.forEach.call(panel.children, function (child) {
                height = Math.max(height, child.offsetHeight)
            })
        }
        list.classList.toggle('is_active', !!panel)
        list.style.setProperty('--lnb-h', height + 'px')
    }

    var lnbClosedAt = -Infinity

    function setLnbState(li, open) {
        var changed = li.classList.contains('is_open') !== open
        li.classList.toggle('is_open', open)
        var link = li.querySelector(':scope > a')
        if (link) link.setAttribute('aria-expanded', String(open))
        if (open) closeAllLnb(li)
        if (!changed) return
        // 옆 메뉴로 옮길 때는 닫힘 직후 열린다. 앞 메뉴 내용을 바로 걷어 내게 CSS 에 알린다
        var isSwitch = open && performance.now() - lnbClosedAt < 60
        li.parentElement.classList.toggle('is_switch', isSwitch)
        if (!open) lnbClosedAt = performance.now()
        syncLnbHeight()
    }

    function initGnbMenu() {
        var items = document.querySelectorAll('[data-gnb-menu]')
        if (!items.length) return

        items.forEach(function (li) {
            var link = li.querySelector(':scope > a')
            if (link) link.setAttribute('aria-expanded', 'false')

            li.addEventListener('mouseenter', function () {
                if (gnbWide.matches) setLnbState(li, true)
            })
            li.addEventListener('mouseleave', function () {
                if (gnbWide.matches) setLnbState(li, false)
            })
            // 초점이 메뉴 밖으로 나갈 때만 닫습니다. 안에서 옮겨 다닐 때는 그대로 둡니다.
            li.addEventListener('focusin', function () {
                if (gnbWide.matches) setLnbState(li, true)
            })
            li.addEventListener('focusout', function (event) {
                if (gnbWide.matches && !li.contains(event.relatedTarget)) setLnbState(li, false)
            })

            if (!link) return
            link.addEventListener('click', function (event) {
                if (!gnbWide.matches) {
                    event.preventDefault()
                    setLnbState(li, !li.classList.contains('is_open'))
                    return
                }
                if (li.classList.contains('is_open')) return
                event.preventDefault()
                setLnbState(li, true)
            })
        })

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') closeAllLnb(null)
        })
        // 폭이 바뀌면 칸 수와 줄바꿈이 달라진다
        window.addEventListener('resize', syncLnbHeight)
        // 서랍에서 펴 둔 메뉴가 PC 폭에서 메뉴판으로 열려 있지 않게
        gnbWide.addEventListener('change', function () { closeAllLnb(null) })
    }

    /* ───────────────────────────────────────────────
       통합검색 레이어

         <button type="button" class="btn_srch" data-srch-toggle="srch_layer" aria-controls="srch_layer" aria-expanded="false">통합검색</button>
         <div class="srch_layer" id="srch_layer" hidden> ... </div>

       닫기 버튼은 따로 없다 — 연 버튼이 닫기(X)로 바뀐다. 레이어 자신이 딤이다. 검색창(.srch_box) 밖은 헤더까지 어디를 눌러도 닫힌다.
       ─────────────────────────────────────────────── */
    function initSrchLayer() {
        var button = document.querySelector('[data-srch-toggle]')
        var layer = button && document.getElementById(button.dataset.srchToggle)
        if (!layer) return
        var header = layer.closest('#header')
        var label = button.querySelector('.sr_only')

        function setOpen(open) {
            if (open === !layer.hidden) return
            layer.hidden = !open
            button.setAttribute('aria-expanded', String(open))
            if (label) label.textContent = open ? '통합검색 닫기' : '통합검색'
            // 투명한 헤더도 레이어가 열린 동안은 흰 바탕으로 둔다
            if (header) header.classList.toggle('is_srch_open', open)
            if (open) {
                closeAllLnb(null)
                lockScroll()
                getFocusables(layer)[0].focus()
            } else {
                // 다른 버튼을 눌러 닫혔으면 초점을 뺏지 않는다
                var restore = layer.contains(document.activeElement) || document.activeElement === document.body
                unlockScroll()
                if (restore) button.focus()
            }
        }

        // 닫기 버튼이 레이어 밖(헤더)에 있어 createFocusTrap 을 못 쓴다. 검색창과 그 버튼 사이만 돈다
        document.addEventListener('keydown', function (event) {
            if (layer.hidden) return
            if (event.key === 'Escape') setOpen(false)
            if (event.key !== 'Tab') return
            event.preventDefault()
            var list = getFocusables(layer).concat(button)
            var index = list.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1)
            list[(index + list.length) % list.length].focus()
        })

        document.addEventListener('click', function (event) {
            if (event.target.closest('[data-srch-toggle]')) setOpen(layer.hidden)
            else if (!event.target.closest('.srch_box')) setOpen(false)
        })

        // 검색창 위로 메뉴판이 겹쳐 펼쳐지지 않게
        document.querySelectorAll('[data-gnb-menu]').forEach(function (li) {
            li.addEventListener('mouseenter', function () { setOpen(false) })
        })
    }

    function init() {
        initGnb()
        initGnbMenu()
        initSrchLayer()
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init)
    } else {
        init()
    }
})(window, document)
