// js/openvpn.js - OpenVPN instances management

const OpenVPN = {
    instances: [],

    init() {
        this.setupEventListeners();
        this.loadInstances();
    },

    setupEventListeners() {
        const addInstanceBtn = document.getElementById('add-instance-btn');
        if (addInstanceBtn) {
            addInstanceBtn.addEventListener('click', () => this.openInstanceForm());
        }

        // Instance modal handlers
        const cancelInstanceBtn = document.getElementById('cancel-instance-btn');
        const saveInstanceBtn = document.getElementById('save-instance-btn');
        
        if (cancelInstanceBtn) {
            cancelInstanceBtn.addEventListener('click', () => {
                $('#instanceModalOverlay').style.display = 'none';
            });
        }

        if (saveInstanceBtn) {
            saveInstanceBtn.addEventListener('click', () => this.saveInstance());
        }

        // Close modal on overlay click
        const instanceOverlay = document.getElementById('instanceModalOverlay');
        if (instanceOverlay) {
            instanceOverlay.addEventListener('click', (e) => {
                if (e.target === instanceOverlay) {
                    instanceOverlay.style.display = 'none';
                }
            });
        }
    },

    async loadInstances() {
        try {
            // This would be replaced with actual API call
            // const data = await window.Core.API.get('/api/openvpn/instances');
            // this.instances = data;
            
            // Mock data for demonstration
            this.instances = [
                { id: 1, name: 'main-server', role: 'server', protocol: 'udp', port: 1194, status: 'running', description: 'Main VPN server' },
                { id: 2, name: 'backup-server', role: 'server', protocol: 'tcp', port: 443, status: 'stopped', description: 'Backup VPN server' }
            ];
            
            this.renderInstances();
        } catch (error) {
            console.error('Failed to load instances:', error);
        }
    },

    renderInstances() {
        const tbody = document.getElementById('instances-table-body');
        if (!tbody) return;

        tbody.innerHTML = '';

        if (this.instances.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="small" style="text-align:center;padding:20px">No instances found</td></tr>';
            return;
        }

        this.instances.forEach(instance => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${window.Core.escapeHtml(instance.name)}</td>
                <td>${window.Core.escapeHtml(instance.role)}</td>
                <td>${window.Core.escapeHtml(instance.protocol)}</td>
                <td>${instance.port}</td>
                <td>
                    <span class="status-badge ${instance.status === 'running' ? 'status-enabled' : 'status-disabled'}">
                        ${instance.status}
                    </span>
                </td>
                <td>${window.Core.escapeHtml(instance.description)}</td>
                <td class="actions">
                    <button class="btn" onclick="OpenVPN.editInstance(${instance.id})">Edit</button>
                    <button class="btn" onclick="OpenVPN.toggleInstance(${instance.id})">
                        ${instance.status === 'running' ? 'Stop' : 'Start'}
                    </button>
                    <button class="btn btn-danger" onclick="OpenVPN.deleteInstance(${instance.id})">Delete</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    },

    openInstanceForm(instance = null) {
        const overlay = document.getElementById('instanceModalOverlay');
        const title = document.getElementById('instance-modal-title');
        
        if (!overlay || !title) {
            console.error('OpenVPN modal elements not found');
            return;
        }

        title.textContent = instance ? 'Edit OpenVPN Instance' : 'Add OpenVPN Instance';
        
        if (instance) {
            // Populate form with instance data
            $('#instance-role').value = instance.role || 'server';
            $('#instance-description').value = instance.description || '';
            $('#instance-protocol').value = instance.protocol || 'udp';
            $('#instance-port').value = instance.port || 1194;
            $('#instance-type').value = instance.type || 'tun';
            $('#instance-server-ip').value = instance.server_ip || '';
            $('#instance-topology').value = instance.topology || 'subnet';
            $('#instance-local-network').value = instance.local_network || '';
            $('#instance-server-name').value = instance.server_name || '';
            $('#instance-cert-depth').value = instance.cert_depth || 1;
            $('#instance-reneg-time').value = instance.reneg_time || 3600;
            $('#instance-auth-lifetime').value = instance.auth_lifetime || 0;
            $('#instance-tls-key').value = instance.tls_key || '';
            $('#instance-redirect-gateway').value = instance.redirect_gateway || '0';
            $('#instance-dns-servers').value = instance.dns_servers || '';
            $('#instance-ntp-servers').value = instance.ntp_servers || '';
            
            // Checkboxes
            $('#instance-verify-remote-cert').checked = instance.verify_remote_cert || false;
            $('#instance-verify-client-cert').checked = instance.verify_client_cert || false;
            $('#instance-use-ocsp').checked = instance.use_ocsp || false;
            $('#instance-strict-cn').checked = instance.strict_cn || false;
            
            // Options checkboxes
            $('#instance-opt-block-ipv6').checked = instance.opt_block_ipv6 || false;
            $('#instance-opt-client-to-client').checked = instance.opt_client_to_client || false;
            $('#instance-opt-duplicate-cn').checked = instance.opt_duplicate_cn || false;
            $('#instance-opt-float').checked = instance.opt_float || false;
            $('#instance-opt-passtos').checked = instance.opt_passtos || false;
            
            // Push options checkboxes
            $('#instance-push-block-ipv6').checked = instance.push_block_ipv6 || false;
            $('#instance-push-block-outside-dns').checked = instance.push_block_outside_dns || false;
            $('#instance-push-register-dns').checked = instance.push_register_dns || false;
        } else {
            // Reset form to defaults
            $('#instance-role').value = 'server';
            $('#instance-description').value = '';
            $('#instance-protocol').value = 'udp';
            $('#instance-port').value = 1194;
            $('#instance-type').value = 'tun';
            $('#instance-server-ip').value = '';
            $('#instance-topology').value = 'subnet';
            $('#instance-local-network').value = '';
            $('#instance-server-name').value = '';
            $('#instance-cert-depth').value = 1;
            $('#instance-reneg-time').value = 3600;
            $('#instance-auth-lifetime').value = 0;
            $('#instance-tls-key').value = '';
            $('#instance-redirect-gateway').value = '0';
            $('#instance-dns-servers').value = '';
            $('#instance-ntp-servers').value = '';
            
            // Reset checkboxes
            $('#instance-verify-remote-cert').checked = false;
            $('#instance-verify-client-cert').checked = false;
            $('#instance-use-ocsp').checked = false;
            $('#instance-strict-cn').checked = false;
            
            // Reset options checkboxes
            $('#instance-opt-block-ipv6').checked = false;
            $('#instance-opt-client-to-client').checked = false;
            $('#instance-opt-duplicate-cn').checked = false;
            $('#instance-opt-float').checked = false;
            $('#instance-opt-passtos').checked = false;
            
            // Reset push options checkboxes
            $('#instance-push-block-ipv6').checked = false;
            $('#instance-push-block-outside-dns').checked = false;
            $('#instance-push-register-dns').checked = false;
        }
        
        overlay.style.display = 'flex';
    },

    async saveInstance() {
        const instanceData = {
            role: $('#instance-role').value,
            description: $('#instance-description').value,
            protocol: $('#instance-protocol').value,
            port: parseInt($('#instance-port').value),
            type: $('#instance-type').value,
            server_ip: $('#instance-server-ip').value,
            topology: $('#instance-topology').value,
            local_network: $('#instance-local-network').value,
            server_name: $('#instance-server-name').value,
            cert_depth: parseInt($('#instance-cert-depth').value),
            reneg_time: parseInt($('#instance-reneg-time').value),
            auth_lifetime: parseInt($('#instance-auth-lifetime').value),
            tls_key: $('#instance-tls-key').value,
            redirect_gateway: $('#instance-redirect-gateway').value,
            dns_servers: $('#instance-dns-servers').value,
            ntp_servers: $('#instance-ntp-servers').value,
            
            // Checkboxes
            verify_remote_cert: $('#instance-verify-remote-cert').checked,
            verify_client_cert: $('#instance-verify-client-cert').checked,
            use_ocsp: $('#instance-use-ocsp').checked,
            strict_cn: $('#instance-strict-cn').checked,
            
            // Options
            opt_block_ipv6: $('#instance-opt-block-ipv6').checked,
            opt_client_to_client: $('#instance-opt-client-to-client').checked,
            opt_duplicate_cn: $('#instance-opt-duplicate-cn').checked,
            opt_float: $('#instance-opt-float').checked,
            opt_passtos: $('#instance-opt-passtos').checked,
            
            // Push options
            push_block_ipv6: $('#instance-push-block-ipv6').checked,
            push_block_outside_dns: $('#instance-push-block-outside-dns').checked,
            push_register_dns: $('#instance-push-register-dns').checked
        };

        try {
            // This would be replaced with actual API call
            // if (instanceId) {
            //     await window.Core.API.put(`/api/openvpn/instances/${instanceId}`, instanceData);
            // } else {
            //     await window.Core.API.post('/api/openvpn/instances', instanceData);
            // }
            
            console.log('Saving OpenVPN instance:', instanceData);
            
            // Mock save - add to instances array
            const newInstance = {
                id: this.instances.length + 1,
                name: instanceData.server_name || 'new-instance',
                role: instanceData.role,
                protocol: instanceData.protocol,
                port: instanceData.port,
                status: 'stopped',
                description: instanceData.description,
                ...instanceData
            };
            
            this.instances.push(newInstance);
            this.renderInstances();
            
            $('#instanceModalOverlay').style.display = 'none';
            alert('OpenVPN instance saved successfully!');
        } catch (error) {
            alert('Failed to save instance: ' + error.message);
        }
    },

    async editInstance(id) {
        const instance = this.instances.find(i => i.id === id);
        if (instance) {
            this.openInstanceForm(instance);
        }
    },

    async toggleInstance(id) {
        const instance = this.instances.find(i => i.id === id);
        if (!instance) return;

        try {
            // This would be replaced with actual API call
            // await window.Core.API.post(`/api/openvpn/instances/${id}/toggle`);
            
            instance.status = instance.status === 'running' ? 'stopped' : 'running';
            this.renderInstances();
            
            alert(`Instance ${instance.name} ${instance.status === 'running' ? 'started' : 'stopped'} successfully!`);
        } catch (error) {
            alert('Failed to toggle instance: ' + error.message);
        }
    },

    async deleteInstance(id) {
        if (!confirm('Are you sure you want to delete this instance?')) return;

        try {
            // This would be replaced with actual API call
            // await window.Core.API.delete(`/api/openvpn/instances/${id}`);
            
            this.instances = this.instances.filter(i => i.id !== id);
            this.renderInstances();
            
            alert('Instance deleted successfully!');
        } catch (error) {
            alert('Failed to delete instance: ' + error.message);
        }
    }
};

// Initialize when loaded
window.OpenVPN = OpenVPN;