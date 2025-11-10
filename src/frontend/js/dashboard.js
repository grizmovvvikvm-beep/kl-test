// js/dashboard.js - Real-time metrics and monitoring

const Dashboard = {
    metricsInterval: null,
    
    init() {
        this.startLiveMetrics();
        this.setupEventListeners();
    },
    
    startLiveMetrics() {
        this.metricsInterval = setInterval(() => {
            this.updateMetrics();
        }, 5000);
        
        // Initial update
        this.updateMetrics();
    },
    
    async updateMetrics() {
        try {
            const data = await window.Core.API.get('/api/system/info');
            this.updateDashboardMetrics(data);
        } catch (error) {
            console.error('Failed to update metrics:', error);
            this.showErrorState();
        }
    },
    
    updateDashboardMetrics(data) {
        // Update CPU gauge
        this.updateGauge('cpuGauge', data.system?.cpu_percent || 0);
        
        // Update memory bar
        this.updateProgressBar('memoryBar', data.memory?.percent || 0);
        this.updateMemoryText(data.memory);
        
        // Update connection counter
        const connectionsEl = document.getElementById('activeConnections');
        if (connectionsEl) {
            connectionsEl.textContent = data.services?.vpn_processes || '0';
        }
        
        // Update alerts
        this.updateAlerts(data.services?.active_alerts || 0);
    },
    
    updateGauge(elementId, value) {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = `${Math.round(value)}%`;
            element.style.color = value > 80 ? '#ef4444' : value > 60 ? '#f59e0b' : '#22c55e';
        }
    },
    
    updateProgressBar(elementId, percent) {
        const element = document.getElementById(elementId);
        if (element) {
            element.style.width = `${Math.min(100, Math.max(0, percent))}%`;
            element.style.background = percent > 80 ? '#ef4444' : percent > 60 ? '#f59e0b' : '#3b82f6';
        }
    },
    
    updateMemoryText(memory) {
        const element = document.getElementById('memoryText');
        if (element && memory) {
            const used = this.formatBytes(memory.used || 0);
            const total = this.formatBytes(memory.total || 0);
            element.textContent = `${used} / ${total}`;
        }
    },
    
    updateAlerts(alertCount) {
        const alertsList = document.getElementById('alertsList');
        if (!alertsList) return;
        
        if (alertCount > 0) {
            alertsList.innerHTML = `
                <span style="color: #ef4444;">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    ${alertCount} active alert(s)
                </span>
            `;
        } else {
            alertsList.innerHTML = '<span style="color: #22c55e;">No alerts</span>';
        }
    },
    
    showErrorState() {
        this.updateGauge('cpuGauge', 0);
        this.updateProgressBar('memoryBar', 0);
        
        const connectionsEl = document.getElementById('activeConnections');
        if (connectionsEl) connectionsEl.textContent = '--';
        
        const memoryTextEl = document.getElementById('memoryText');
        if (memoryTextEl) memoryTextEl.textContent = '-- / --';
    },
    
    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },
    
    setupEventListeners() {
        // Additional dashboard-specific event listeners can go here
    },
    
    destroy() {
        if (this.metricsInterval) {
            clearInterval(this.metricsInterval);
            this.metricsInterval = null;
        }
    }
};

// Initialize when loaded
window.Dashboard = Dashboard;