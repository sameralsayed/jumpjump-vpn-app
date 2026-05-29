/**
 * Jump Jump VPN App - تطبيق VPN المحاكي
 * Main Application JavaScript
 */

$(document).ready(function() {
  'use strict';

  // =============================================
  // قائمة الخوادم
  // =============================================
  const servers = [
    { name: '🇺🇸 الولايات المتحدة - نيويورك', ip: '45.33.22.11', ping: 45, country: 'US' },
    { name: '🇬🇧 المملكة المتحدة - لندن', ip: '89.40.12.55', ping: 38, country: 'GB' },
    { name: '🇩🇪 ألمانيا - فرانكفورت', ip: '23.105.78.90', ping: 32, country: 'DE' },
    { name: '🇫🇷 فرنسا - باريس', ip: '51.15.44.77', ping: 35, country: 'FR' },
    { name: '🇳🇱 هولندا - أمستردام', ip: '37.46.88.12', ping: 28, country: 'NL' },
    { name: '🇨🇦 كندا - تورونتو', ip: '192.95.33.66', ping: 55, country: 'CA' },
    { name: '🇦🇺 أستراليا - سيدني', ip: '103.25.67.89', ping: 120, country: 'AU' },
    { name: '🇯🇵 اليابان - طوكيو', ip: '45.76.90.22', ping: 180, country: 'JP' },
    { name: '🇸🇬 سنغافورة', ip: '128.199.44.55', ping: 95, country: 'SG' },
    { name: '🇧🇷 البرازيل - ساو باولو', ip: '177.54.33.21', ping: 160, country: 'BR' },
    { name: '🇿🇦 جنوب أفريقيا - كيب تاون', ip: '102.23.11.77', ping: 200, country: 'ZA' },
    { name: '🇦🇪 الإمارات - دبي', ip: '86.111.45.78', ping: 55, country: 'AE' },
    { name: '🇹🇷 تركيا - إسطنبول', ip: '95.10.44.33', ping: 42, country: 'TR' },
    { name: '🇷🇺 روسيا - موسكو', ip: '45.67.89.12', ping: 85, country: 'RU' },
    { name: '🇮🇳 الهند - مومباي', ip: '103.15.66.44', ping: 110, country: 'IN' },
  ];

  let selectedServer = servers[0];
  let isConnected = false;
  let connectionTimer = null;
  let secondsElapsed = 0;
  let dataSimulator = null;
  let downData = 0;
  let upData = 0;
  let currentSpeed = 0;

  // =============================================
  // الثيم
  // =============================================
  function initTheme() {
    const saved = localStorage.getItem('jjvpn_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', saved);
    $('#themeToggle i').attr('class', `fas ${saved === 'dark' ? 'fa-sun' : 'fa-moon'}`);
  }
  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('jjvpn_theme', next);
    $('#themeToggle i').attr('class', `fas ${next === 'dark' ? 'fa-sun' : 'fa-moon'}`);
    showToast(next === 'dark' ? '🌙 تم تفعيل الوضع الليلي' : '☀️ تم تفعيل الوضع النهاري');
  }
  initTheme();
  $('#themeToggle').on('click', toggleTheme);

  // =============================================
  // Toast
  // =============================================
  window.showToast = function(msg, type) {
    type = type || 'success';
    const colors = {
      success: 'linear-gradient(135deg, #00b894, #00d2a0)',
      error: 'linear-gradient(135deg, #ff6b6b, #ee5a24)',
      info: 'linear-gradient(135deg, #1a73e8, #4a9af5)',
      warning: 'linear-gradient(135deg, #fdcb6e, #e17055)'
    };
    const toast = $(`<div class="toast-msg" style="background:${colors[type] || colors.info}">${msg}</div>`);
    $('#toastContainer').append(toast);
    setTimeout(() => toast.css({ opacity: 1, transform: 'translateY(0)' }), 50);
    setTimeout(() => {
      toast.css({ opacity: 0, transform: 'translateY(-20px)' });
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  };

  // =============================================
  // عرض الخوادم
  // =============================================
  function renderServers(filter) {
    const list = $('#serverList');
    list.empty();
    const filtered = filter
      ? servers.filter(s => s.name.includes(filter) || s.country.includes(filter))
      : servers;

    filtered.forEach(s => {
      const pingClass = s.ping < 60 ? 'good' : s.ping < 120 ? 'ok' : 'bad';
      const active = s.name === selectedServer.name ? 'active' : '';
      list.append(`
        <div class="server-item ${active}" data-server="${s.name}">
          <div class="d-flex align-items-center">
            <span class="server-flag">${s.name.slice(0, 2)}</span>
            <div class="server-info">
              <div class="server-name">${s.name}</div>
              <div class="server-ip">${s.ip}</div>
            </div>
          </div>
          <span class="server-ping ${pingClass}">${s.ping} ms</span>
        </div>
      `);
    });

    $('.server-item').on('click', function() {
      const name = $(this).data('server');
      const server = servers.find(s => s.name === name);
      if (server) {
        selectedServer = server;
        renderServers($('#serverSearch').val());
        if (isConnected) {
          showToast(`📍 تم التبديل إلى ${server.name.slice(2)}`, 'info');
          updateConnectionInfo();
        }
      }
    });
  }

  // بحث الخوادم
  $('#serverSearch').on('input', function() {
    renderServers($(this).val());
  });

  // =============================================
  // الاتصال / قطع الاتصال
  // =============================================
  function toggleConnection() {
    if (isConnected) {
      disconnect();
    } else {
      connect();
    }
  }

  function connect() {
    if (isConnected) return;
    isConnected = true;

    // تحديث واجهة الاتصال
    $('#mainConnectBtn').addClass('connected');
    $('#connectText').text('🟢 متصل');
    $('#connectStatus').text(`متصل عبر ${selectedServer.name.slice(2)}`);

    $('#dashboardConnectBtn')
      .removeClass('btn-primary').addClass('btn-danger')
      .html('<i class="fas fa-power-off"></i> <span>قطع الاتصال</span>');

    $('#connectionStateText').text('🟢 متصل');
    $('#connectionSubtext').text(`متصل بخادم ${selectedServer.name.slice(2)}`);
    $('#indicatorDot').parent().parent().addClass('connected');
    $('#connDetails').show();

    updateConnectionInfo();

    // بدء عداد الوقت
    secondsElapsed = 0;
    connectionTimer = setInterval(function() {
      secondsElapsed++;
      const mins = Math.floor(secondsElapsed / 60);
      const secs = secondsElapsed % 60;
      $('#connectionTimer').text(
        String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0')
      );
    }, 1000);

    // محاكاة البيانات
    downData = Math.floor(Math.random() * 50) + 10;
    upData = Math.floor(Math.random() * 15) + 3;
    currentSpeed = Math.floor(Math.random() * 30) + 15;
    updateDataUsage();

    dataSimulator = setInterval(function() {
      downData += Math.random() * 2;
      upData += Math.random() * 0.5;
      currentSpeed = Math.floor(Math.random() * 20) + 15 + Math.sin(Date.now() / 2000) * 10;
      updateDataUsage();
    }, 2000);

    showToast(`✅ متصل بخادم ${selectedServer.name.slice(2)}`, 'success');
    updateStatsCounter();
  }

  function disconnect() {
    if (!isConnected) return;
    isConnected = false;

    $('#mainConnectBtn').removeClass('connected');
    $('#connectText').text('اضغط للاتصال');
    $('#connectStatus').text('غير متصل');

    $('#dashboardConnectBtn')
      .removeClass('btn-danger').addClass('btn-primary')
      .html('<i class="fas fa-power-off"></i> <span>اتصال</span>');

    $('#connectionStateText').text('غير متصل');
    $('#connectionSubtext').text('اضغط على زر الاتصال للبدء');
    $('#indicatorDot').parent().parent().removeClass('connected');
    $('#connDetails').hide();

    clearInterval(connectionTimer);
    clearInterval(dataSimulator);
    connectionTimer = null;
    dataSimulator = null;

    showToast('🔴 تم قطع الاتصال', 'warning');
  }

  function updateConnectionInfo() {
    const ips = ['10.8.0.' + Math.floor(Math.random() * 250 + 2), '172.16.0.' + Math.floor(Math.random() * 250 + 2), '192.168.50.' + Math.floor(Math.random() * 250 + 2)];
    const vIp = ips[Math.floor(Math.random() * ips.length)];
    $('#virtualIp').text(vIp);
    $('#connectedServer').text(selectedServer.name);
  }

  function updateDataUsage() {
    $('#downData').text(Math.floor(downData));
    $('#upData').text(Math.floor(upData));
    $('#speedData').text(Math.floor(currentSpeed));

    // تحديث الحلقة
    const total = 200;
    const used = Math.min(downData + upData, total);
    const percent = Math.min(Math.round((used / total) * 100), 100);
    const offset = 264 - (264 * percent / 100);
    $('#usageRing').css('stroke-dashoffset', offset);
    $('#usagePercent').text(percent + '%');
  }

  // =============================================
  // العدادات
  // =============================================
  let countersAnimated = false;
  function animateCounters() {
    if (countersAnimated) return;
    countersAnimated = true;
    $('.hs-num').each(function() {
      const $this = $(this);
      const target = parseInt($this.data('target'));
      if (!target) return;
      let current = 0;
      const step = Math.max(1, Math.ceil(target / 80));
      const timer = setInterval(function() {
        current += step;
        if (current >= target) {
          $this.text(target.toLocaleString());
          clearInterval(timer);
        } else {
          $this.text(current.toLocaleString());
        }
      }, 25);
    });
  }

  let statsCount = parseInt(localStorage.getItem('jjvpn_connections') || '48200');
  function updateStatsCounter() {
    statsCount++;
    localStorage.setItem('jjvpn_connections', String(statsCount));
  }

  $(window).on('scroll', function() {
    const statsTop = $('.stats-highlight').offset().top;
    const scrollBottom = $(window).scrollTop() + $(window).height();
    if (statsTop < scrollBottom - 50) animateCounters();

    if ($(this).scrollTop() > 500) {
      $('#scrollTopBtn').addClass('visible');
    } else {
      $('#scrollTopBtn').removeClass('visible');
    }
  });

  setTimeout(animateCounters, 1000);

  // =============================================
  // أزرار الاتصال
  // =============================================
  $('#mainConnectBtn, #dashboardConnectBtn').on('click', toggleConnection);

  // =============================================
  // Scroll To Top
  // =============================================
  $('#scrollTopBtn').on('click', function() {
    $('html, body').animate({ scrollTop: 0 }, 500);
  });

  // =============================================
  // Smooth scroll for nav links
  // =============================================
  $('.nav-link, .footer-links a').on('click', function(e) {
    const href = $(this).attr('href');
    if (href && href.startsWith('#')) {
      e.preventDefault();
      const target = $(href);
      if (target.length) {
        $('html, body').animate({ scrollTop: target.offset().top - 70 }, 500);
      }
      $('.nav-link').removeClass('active');
      $(`.nav-link[href="${href}"]`).addClass('active');
      const navCollapse = $('#mainNav');
      if (navCollapse.hasClass('show')) navCollapse.collapse('hide');
    }
  });

  // =============================================
  // تهيئة التطبيق
  // =============================================
  renderServers();

  console.log('🚀 Jump Jump VPN جاهز!');
  console.log('✨ صُنع بواسطة ♥️ سامر السيد');
  console.log('🔗 https://bio.link/samer');
});
