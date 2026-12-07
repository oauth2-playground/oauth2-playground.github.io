const SessionService = {
    SESSIONS_KEY: 'oauth2_playground_sessions',

    _encode(data) {
        try {
            return btoa(unescape(encodeURIComponent(JSON.stringify(data))));
        } catch (error) {
            return '';
        }
    },

    _decode(raw) {
        try {
            return JSON.parse(decodeURIComponent(escape(atob(raw))));
        } catch (error) {
            try {
                return JSON.parse(raw);
            } catch (e) {
                return null;
            }
        }
    },

    _read() {
        try {
            const raw = localStorage.getItem(this.SESSIONS_KEY);
            if (!raw) return { activeId: null, sessions: [] };
            const parsed = this._decode(raw);
            if (!parsed || !Array.isArray(parsed.sessions)) return { activeId: null, sessions: [] };
            return parsed;
        } catch (error) {
            return { activeId: null, sessions: [] };
        }
    },

    _write(state) {
        try {
            localStorage.setItem(this.SESSIONS_KEY, this._encode(state));
        } catch (error) {
            // ignore
        }
    },

    _generateId() {
        return 'sess_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    },

    getSessions() {
        return this._read().sessions;
    },

    getActiveId() {
        return this._read().activeId;
    },

    getActive() {
        const state = this._read();
        return state.sessions.find(s => s.id === state.activeId) || null;
    },

    getActiveData() {
        const session = this.getActive();
        return session ? (session.data || {}) : null;
    },

    saveActiveData(data) {
        let state = this._read();
        let session = state.sessions.find(s => s.id === state.activeId);

        if (!session) {
            // Sessions may have been cleared externally; recreate one so the
            // configuration is never silently lost.
            this.ensureSession();
            state = this._read();
            session = state.sessions.find(s => s.id === state.activeId);
            if (!session) return;
        }

        session.data = data;
        this._write(state);
    },

    createSession(title, data = {}) {
        const state = this._read();
        const session = {
            id: this._generateId(),
            title: (title || 'Session').trim() || 'Session',
            data: data,
            createdAt: Date.now()
        };
        state.sessions.push(session);
        state.activeId = session.id;
        this._write(state);
        return session;
    },

    activateSession(id) {
        const state = this._read();
        if (!state.sessions.some(s => s.id === id)) return null;
        state.activeId = id;
        this._write(state);
        return this.getActive();
    },

    renameSession(id, title) {
        const state = this._read();
        const session = state.sessions.find(s => s.id === id);
        if (!session) return;
        session.title = (title || '').trim() || session.title;
        this._write(state);
    },

    deleteSession(id) {
        const state = this._read();
        const index = state.sessions.findIndex(s => s.id === id);
        if (index === -1) return null;

        state.sessions.splice(index, 1);

        if (state.activeId === id) {
            const next = state.sessions[index] || state.sessions[index - 1] || null;
            state.activeId = next ? next.id : null;
        }

        this._write(state);
        return this.getActive();
    },

    /**
     * Ensures at least one session exists. Migrates any legacy single-session
     * data (stored under StorageService.STORAGE_KEY) into the first session.
     */
    ensureSession() {
        const state = this._read();
        const wasInitialized = localStorage.getItem(this.SESSIONS_KEY) !== null;

        if (state.sessions.length === 0) {
            let legacy = {};
            if (!wasInitialized) {
                // First run: migrate any legacy single-session configuration.
                try {
                    const raw = StorageService.getFromStorage();
                    legacy = raw ? JSON.parse(raw) : {};
                } catch (error) {
                    legacy = {};
                }
            }

            return this.createSession('Session 1', legacy);
        }

        if (!state.activeId || !state.sessions.some(s => s.id === state.activeId)) {
            state.activeId = state.sessions[0].id;
            this._write(state);
        }

        return this.getActive();
    }
};
