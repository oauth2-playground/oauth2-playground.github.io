const UIService = {
    evalIfContentCanBeSavedAndSaveIt(event) {
        event.preventDefault();

        StorageService.saveFormData();
        UIService.showNotification('Configuration saved!', 'success');
    },

    fillFieldsFromCache() {
        const session = SessionService.ensureSession();
        const oauth2PlaygroundData = (session && session.data) || {};

        const fields =[
            'grantType', 'discoveryUrl', 'logoutUrl',
            'tokenUrl', 'authorizationUrl', 'userinfoUrl', 'revocationUrl',
            'clientId', 'clientSecret', 'redirectUri', 'scope', 'refreshTokenUrl',
            'refreshToken', 'codeVerifier', 'codeChallengeMethod'
        ];

        fields.forEach((field) => {
            if (Object.prototype.hasOwnProperty.call(oauth2PlaygroundData, field)) {
                const $element = $('#' + field);
                if ($element.length) {
                    $element.val(oauth2PlaygroundData[field] || '');
                }
            }
        });

        this.renderSessionTabs();

        // Keep the legacy single-key mirror in sync with the active session so
        // that results.html / cb.html / oauth2-service read the right config.
        StorageService.saveDataObject(oauth2PlaygroundData);
    },

    clearFields() {
        const fields =[
            'discoveryUrl', 'logoutUrl',
            'tokenUrl', 'authorizationUrl', 'userinfoUrl', 'revocationUrl',
            'clientId', 'clientSecret', 'redirectUri', 'scope', 'refreshTokenUrl',
            'refreshToken', 'codeVerifier', 'codeChallenge', 'username', 'password',
            'authCodeInput'
        ];

        fields.forEach((field) => {
            const $element = $('#' + field);
            if ($element.length) {
                $element.val('');
            }
        });

        $('#grantType').val('none');
    },

    renderSessionTabs() {
        const $tabs = $('#sessionTabs');
        if (!$tabs.length) return;

        const sessions = SessionService.getSessions();
        const activeId = SessionService.getActiveId();

        $tabs.empty();

        sessions.forEach((session) => {
            const isActive = session.id === activeId;

            const $tab = $('<div></div>')
                .addClass('session-tab group flex-shrink-0 flex items-center gap-1 px-3 py-1 border border-b-0 border-slate-200 cursor-pointer text-xs max-w-[12rem] rounded-t-sm select-none whitespace-nowrap')
                .addClass(isActive ? 'bg-white text-slate-800 -mb-px font-semibold' : 'bg-slate-100 text-slate-500 hover:bg-slate-50')
                .attr('data-session-id', session.id)
                .attr('title', session.title);

            const $label = $('<span></span>')
                .addClass('truncate')
                .text(session.title);

            const $close = $('<button type="button" title="Close session"></button>')
                .addClass('session-tab-close flex-shrink-0 w-4 h-4 flex items-center justify-center leading-none text-slate-400 hover:text-red-500 transition-opacity')
                .addClass(isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')
                .attr('data-session-id', session.id)
                .text('×');

            $tab.append($label, $close);
            $tabs.append($tab);
        });
    },

    switchToSession(id) {
        if (!id || id === SessionService.getActiveId()) return;

        StorageService.saveFormData();

        const session = SessionService.activateSession(id);
        if (!session) return;

        StorageService.saveDataObject(session.data || {});

        this.clearFields();
        this.fillFieldsFromCache();
        this.changeAuthenticationFields($('#grantType').val());
        this.clearVisualization();
    },

    confirmDeleteSession(id) {
        const sessions = SessionService.getSessions();
        const session = sessions.find(s => s.id === id);
        if (!session) return;

        const wasActive = id === SessionService.getActiveId();

        this.showModal(`Close session "${session.title}"? Its configuration will be lost.`, () => {
            const active = SessionService.deleteSession(id);

            if (!active) {
                SessionService.ensureSession();
            }

            if (wasActive) {
                this.clearFields();
                this.fillFieldsFromCache();
                $('#grantType').val('none');
                this.changeAuthenticationFields('none');
                this.clearVisualization();
            } else {
                this.renderSessionTabs();
            }
        });
    },

    promptRenameSession(id) {
        const $tabs = $('#sessionTabs');
        if (!$tabs.length) return;

        const sessions = SessionService.getSessions();
        const session = sessions.find(s => s.id === id);
        if (!session) return;

        const $input = $('<input type="text">')
            .attr('id', 'renameSessionInput')
            .val(session.title)
            .addClass('px-2 py-1 border border-blue-400 text-slate-800 text-xs bg-white outline-none rounded-t-sm w-40')
            .attr('maxlength', '40');

        $tabs.append($input);
        $input.trigger('focus').trigger('select');

        let done = false;
        const finish = (save) => {
            if (done) return;
            done = true;
            const title = $input.val().trim();
            if (save && title) {
                SessionService.renameSession(id, title);
            }
            $input.remove();
            this.renderSessionTabs();
        };

        $input.on('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                finish(true);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                finish(false);
            }
        });

        $input.on('blur', () => finish(true));
    },

    promptNewSession() {
        const $tabs = $('#sessionTabs');
        if (!$tabs.length) return;
        if ($('#newSessionInput').length) {
            $('#newSessionInput').trigger('focus');
            return;
        }

        const $input = $('<input type="text">')
            .attr('id', 'newSessionInput')
            .attr('placeholder', 'Session name')
            .addClass('px-2 py-1 border border-blue-400 text-slate-800 text-xs bg-white outline-none rounded-t-sm w-40')
            .attr('maxlength', '40');

        $tabs.append($input);
        $input.trigger('focus');

        const commit = () => {
            const title = $input.val().trim();
            if (title) {
                StorageService.saveFormData();
                SessionService.createSession(title, {});
                this.clearFields();
                this.fillFieldsFromCache();
                $('#grantType').val('none');
                this.changeAuthenticationFields('none');
                this.clearVisualization();
                this.showNotification(`Session "${title}" created`, 'success');
            }
            $input.remove();
        };

        $input.on('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                commit();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                $input.remove();
            }
        });

        $input.on('blur', () => {
            // small delay so Enter key handler runs first
            setTimeout(() => {
                if ($('#newSessionInput').length) commit();
            }, 120);
        });
    },

    changeAuthenticationFields(selectedGrantType) {
        if (selectedGrantType && selectedGrantType !== 'none') {
            this.updateFieldsForGrantType(selectedGrantType);
        } else {
            const $dynamicFields = $('#dynamicFields');
            $dynamicFields.find('div').not('.hidden').each(function() {
                $(this).addClass('hidden');
            });
        }
        this.updateVisualization();
        this.clearVisualization();
    },

    showNotification(message, type = 'info') {
        const $notification = $('<div></div>');
        const colors = {
            success: "bg-green-100 text-green-700 border-green-300",
            error: "bg-red-100 text-red-700 border-red-300",
            info: "bg-blue-100 text-blue-700 border-blue-300",
            warning: "bg-yellow-100 text-yellow-700 border-yellow-300"
        };
        // const colors = {
        //     success: 'bg-white border-l-4 border-green-500 text-gray-800 shadow-md',
        //     error: 'bg-white border-l-4 border-red-500 text-gray-800 shadow-md',
        //     warning: 'bg-white border-l-4 border-yellow-500 text-gray-800 shadow-md',
        //     info: 'bg-white border-l-4 border-blue-500 text-gray-800 shadow-md'
        // };

        $notification
            .addClass(`${colors[type]} px-4 py-3 rounded-sm notification-enter`)
            .html(`
        <div class="flex items-center justify-between">
            <span>${message}</span>
        </div>
    `);

        $('#notifications').append($notification);

        requestAnimationFrame(() => {
            $notification.removeClass('notification-enter').addClass('notification-enter-active');
        });

        setTimeout(() => {
            if ($notification.parent().length) {
                $notification.addClass('notification-exit-active');
                setTimeout(() => $notification.remove(), 300);
            }
        }, 5000)
    },

    showLoading(buttonId) {
        const $button = $('#' + buttonId);

        if ($button.length) {
            $button.addClass('loading-btn');
            $button.prop('disabled', true);
            $button.css('color', 'transparent');
        }
    },

    hideLoading(buttonId) {
        const $button = $('#' + buttonId);
        if ($button.length) {
            $button.removeClass('loading-btn');
            $button.prop('disabled', false);
            $button.css('color', '');
        }
    },

    showModal(message, onConfirm) {
        $('#modalMessage').text(message);
        $('#confirmModal').removeClass('hidden').addClass('flex');

        $('#modalConfirm').off('click').on('click', () => {
            this.hideModal();
            if (onConfirm) onConfirm();
        });
        const $modalCancel = $('#modalCancel');
        $modalCancel.off('click');
        $modalCancel.on('click', () => {
            this.hideModal();
        });
    },

    hideModal() {
        $('#confirmModal').addClass('hidden').removeClass('flex');
    },

    async updateVisualization() {
        const $grantType = $('#grantType').val() || 'None selected';
        const $clientId = $('#clientId').val() || 'Not set';
        const $authUrl = $('#authorizationUrl').val() || 'Not set';
        const $tokenUrl = $('#tokenUrl').val() || 'Not set';

        $('#configGrantType').text(
            $grantType
                .replace(/_/g, ' ')
                .replace(/\b\w/g, l => l.toUpperCase())
        );
        $('#configClientId').text($clientId || 'Not set');
        $('#configAuthUrl').text($authUrl);
        $('#configTokenUrl').text($tokenUrl);
    },

    async generateAndSetPKCE(forceRegeneration) {
        const PKCE_VALUES = "pkce_values";

        const $methodSelect = $('#codeChallengeMethod');
        const method = $methodSelect.length ? $methodSelect.val() : 'S256';

        const $verifierInput = $('#codeVerifier');
        const $challengeInput = $('#codeChallenge');

        if ($verifierInput.val() !== "" && !forceRegeneration) {
            const codeChallenge = await Utils.generateCodeChallenge($verifierInput.val(), method);
            const codeVerifier = $verifierInput.val();

            // StorageService.saveInStorage(PKCE_VALUES, `${codeVerifier}|${codeChallenge}|${method}`, sessionStorage);

            $challengeInput.val(codeChallenge);

        } else {
            const pkce = Utils.generatePKCEPairs(method);

            // StorageService.saveInStorage(PKCE_VALUES, `${pkce.codeVerifier}|${pkce.codeChallenge}|${method}`, sessionStorage);

            if ($verifierInput.length) $verifierInput.val(pkce.codeVerifier);
            if ($challengeInput.length) $challengeInput.val(pkce.codeChallenge);
            if ($methodSelect.length) $methodSelect.val(method);
        }
    },

    updateFieldsForGrantType(grantType) {
        const $dynamicFields = $('#dynamicFields')

        const getElementWithFieldId = (id) =>
            $dynamicFields
                .children()
                .filter(function() {
                    return $(this)
                        .find(`#${id}`).length > 0;
                })

        const commonFields = ["tokenUrl", "authorizationUrl", "scope", "logoutUrl"];
        const grantTypeFields = {
            authorization_code_pkce: [...commonFields, "redirectUri", "codeVerifier", "codeChallenge", "codeChallengeMethod", "authCodeInput"],
            authorization_code: ["clientSecret", ...commonFields, "redirectUri", "authCodeInput"],
            implicit: ["authorizationUrl", "redirectUri", "scope", "logoutUrl"],
            password: ["clientSecret", "tokenUrl", "scope", "username", "revocationUrl"],
            client_credentials: ["clientSecret", "tokenUrl", "scope", "revocationUrl" ],
            refresh_token: [ "clientSecret", "refreshTokenUrl", "refreshToken", "revocationUrl"]
        };

        const directTokenExchangeGrantTypes = ['password', 'client_credentials', 'refresh_token'];
        if (directTokenExchangeGrantTypes.includes(grantType)) {
            $("#startAuthBtn").text("Get Token");
        } else {
            $("#startAuthBtn").text("Build Request");
        }

         $dynamicFields.children().addClass('hidden');

        if (grantTypeFields[grantType]) {
            const fieldsToShow = grantTypeFields[grantType];
            fieldsToShow.forEach(fieldId => {
                const $fieldElement = getElementWithFieldId(fieldId);

                if ($fieldElement && $fieldElement.length > 0) {
                    $fieldElement.removeClass("hidden");
                    const $redirectUri = $("#redirectUri");
                    if($fieldElement.find("input").first().attr('id') === 'redirectUri' && !$redirectUri.val()) {
                        $redirectUri.val(`${window.location.href}cb.html`);
                    }
                }
            });
        }

        if (grantType === 'authorization_code_pkce') {
            $('#codeChallengeMethod').on('change', () => {
                this.generateAndSetPKCE(false)
            });

            this.generateAndSetPKCE(false);
        }
    },

    showSection(sectionId) {
        $(`#${sectionId}`).removeClass('hidden');
    },

    hideSection(sectionId) {
        $(`#${sectionId}`).addClass('hidden');
    },

    showButton(buttonId) {
        $(`#${buttonId}`)
            .removeClass('hidden')
            .addClass('flex');
    },

    hideButton(buttonId) {
        $(`#${buttonId}`)
            .addClass('hidden')
            .removeClass('flex');
    },

    displayJSON(containerId, data) {
        const container = document.getElementById(containerId);
        if (container) {
            container.textContent = Utils.formatJSON(data);
        }
    },

    clearVisualization() {
        this.hideSection('authUrlSection');
        this.hideSection('authCodeSection');
        this.hideSection('tokenSection');
        this.hideSection('userInfoSection');
        this.hideButton('exchangeCodeBtn');
        this.hideButton('getUserInfoBtn');
        this.hideButton('refreshTokenBtn');
    },

    bindFormEvents() {
        const inputs = ['discoveryUrl', 'baseUrl', 'clientId'];
        inputs.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('input', () => {
                    this.updateVisualization();
                });
            }
        });

        // const authCodeInput = document.getElementById('authCodeInput');
        // if (authCodeInput) {
        //     authCodeInput.addEventListener('input', () => {
        //         const code = authCodeInput.value;
        //         if (code) {
        //             this.showButton('exchangeCodeBtn');
        //         } else {
        //             this.hideButton('exchangeCodeBtn');
        //         }
        //     });
        // }
        const $authCodeInput = $('#authCodeInput');
        if ($authCodeInput.length) {
            $authCodeInput.on('input', () => {
                const code = $authCodeInput.val();
                if (code) {
                    this.showButton('exchangeCodeBtn');
                } else {
                    this.hideButton('exchangeCodeBtn');
                }
            });
        }
    },

    async copyAuthorizationURLOnClick(e) {
        const authUrlDisplay = e.target;
        if (e.button === 0) {
            authUrlDisplay.select();
            try {
                await Utils.copyToClipboard(authUrlDisplay.value);
                UIService.showNotification('Authorization URL copied to clipboard', 'info');
            } catch (err) {
                UIService.showNotification('Failed to copy URL', 'error');
            }
        }
    },

};