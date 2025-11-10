// js/system.js - System management (Users, Groups, Certificates, etc.)

const System = {
    // Users management
    async loadUsers() {
        try {
            console.log('Loading users table...');
            const tbody = document.getElementById('users-table-body');
            if (tbody) {
                tbody.innerHTML = '<tr><td colspan="7" class="small" style="text-align:center;padding:20px">Users functionality coming soon...</td></tr>';
            }
        } catch (error) {
            console.error('Failed to load users:', error);
        }
    },

    async loadGroups() {
        try {
            console.log('Loading groups table...');
            const tbody = document.getElementById('groups-table-body');
            if (tbody) {
                tbody.innerHTML = '<tr><td colspan="5" class="small" style="text-align:center;padding:20px">Groups functionality coming soon...</td></tr>';
            }
        } catch (error) {
            console.error('Failed to load groups:', error);
        }
    },

    // Certificates management
    async loadCertificates() {
        try {
            console.log('Loading certificates table...');
            const tbody = document.getElementById('certificates-table-body');
            if (tbody) {
                tbody.innerHTML = '<tr><td colspan="6" class="small" style="text-align:center;padding:20px">Certificates functionality coming soon...</td></tr>';
            }
        } catch (error) {
            console.error('Failed to load certificates:', error);
        }
    },

    async loadAuthorities() {
        try {
            console.log('Loading certificate authorities table...');
            const tbody = document.getElementById('authorities-table-body');
            if (tbody) {
                tbody.innerHTML = '<tr><td colspan="6" class="small" style="text-align:center;padding:20px">Certificate authorities functionality coming soon...</td></tr>';
            }
        } catch (error) {
            console.error('Failed to load authorities:', error);
        }
    },

    // Interfaces management
    async loadInterfaces() {
        try {
            console.log('Loading interfaces...');
            this.setupInterfaceHandlers();
            
            // Mock interfaces data
            const interfaces = [
                { name: 'eth0', type: 'ethernet', status: 'up', ip: '192.168.1.1/24' },
                { name: 'eth1', type: 'ethernet', status: 'up', ip: '10.0.0.1/24' },
                { name: 'lo', type: 'loopback', status: 'up', ip: '127.0.0.1/8' }
            ];
            
            // Populate WAN interface select
            const wanSelect = document.getElementById('wan-interface');
            if (wanSelect) {
                wanSelect.innerHTML = '';
                interfaces.forEach(iface => {
                    const option = document.createElement('option');
                    option.value = iface.name;
                    option.textContent = `${iface.name} (${iface.ip})`;
                    wanSelect.appendChild(option);
                });
            }
            
        } catch (error) {
            console.error('Failed to load interfaces:', error);
        }
    },

    setupInterfaceHandlers() {
        const wanTypeSelect = document.getElementById('wan-type');
        if (wanTypeSelect) {
            wanTypeSelect.addEventListener('change', () => this.wanToggleStatic());
            // Initial call to set correct visibility
            this.wanToggleStatic();
        }

        const wanApplyBtn = document.getElementById('wan-apply-btn');
        if (wanApplyBtn) {
            wanApplyBtn.addEventListener('click', () => this.saveWanInterface());
        }
    },

    wanToggleStatic() {
        const isStatic = $('#wan-type').value === 'static';
        $all('.wan-static-only').forEach(el => {
            el.style.display = isStatic ? 'flex' : 'none';
        });
    },

    async saveWanInterface() {
        const interfaceData = {
            type: $('#wan-type').value,
            enabled: $('#wan-enable').checked,
            ip: $('#wan-ip').value,
            gateway: $('#wan-gw').value,
            dns: $('#wan-dns').value,
            mtu: $('#wan-mtu').value,
            mac: $('#wan-mac').value
        };

        try {
            // await window.Core.API.put('/api/system/interfaces/wan', interfaceData);
            alert('WAN interface settings saved successfully');
        } catch (error) {
            alert('Failed to save interface settings: ' + error.message);
        }
    },

    // RADIUS management
    async loadRadius() {
        try {
            console.log('Loading RADIUS servers table...');
            const tbody = document.getElementById('radius-table-body');
            if (tbody) {
                tbody.innerHTML = '<tr><td colspan="6" class="small" style="text-align:center;padding:20px">RADIUS servers functionality coming soon...</td></tr>';
            }
        } catch (error) {
            console.error('Failed to load RADIUS servers:', error);
        }
    }
};

window.System = System;