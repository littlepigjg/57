class NoteEditor {
    constructor(scoreRenderer) {
        this.scoreRenderer = scoreRenderer;
        this.notes = [];
        this.barLines = [];
        this.selectedNoteId = null;
        this.selectedBarLineId = null;

        this.currentTool = {
            pitch: 1,
            octave: 0,
            duration: 1,
            dotted: false,
            tie: false
        };

        this.listeners = {
            notesChanged: [],
            barLinesChanged: [],
            selectionChanged: [],
            noteAdded: [],
            noteDeleted: []
        };

        this._initSampleData();
        this._bindCanvasEvents();
        this._bindKeyboardEvents();
        this._syncToRenderer();
    }

    _initSampleData() {
        this.notes = [
            { id: 'n_' + Date.now() + '_1', pitch: 5, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_2', pitch: 3, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_3', pitch: 5, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_4', pitch: 6, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_5', pitch: 5, octave: 0, duration: 1, dotted: false, tie: true },
            { id: 'n_' + Date.now() + '_6', pitch: 5, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_7', pitch: 3, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_8', pitch: 2, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_9', pitch: 1, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_10', pitch: 2, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_11', pitch: 3, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_12', pitch: 5, octave: 0, duration: 2, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_13', pitch: 6, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_14', pitch: 5, octave: 0, duration: 1, dotted: false, tie: true },
            { id: 'n_' + Date.now() + '_15', pitch: 5, octave: 0, duration: 0.5, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_16', pitch: 3, octave: 0, duration: 0.5, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_17', pitch: 2, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_18', pitch: 1, octave: -1, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_19', pitch: 2, octave: 0, duration: 1, dotted: false, tie: false },
            { id: 'n_' + Date.now() + '_20', pitch: 1, octave: 0, duration: 2, dotted: false, tie: false }
        ];

        this.barLines = [
            { id: 'bl_1', position: 4, type: 'single' },
            { id: 'bl_2', position: 8, type: 'single' },
            { id: 'bl_3', position: 12, type: 'single' },
            { id: 'bl_4', position: 16, type: 'double' }
        ];
    }

    on(event, callback) {
        if (this.listeners[event]) {
            this.listeners[event].push(callback);
        }
    }

    _emit(event, data) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(cb => cb(data));
        }
    }

    _syncToRenderer() {
        this.scoreRenderer.setData(this.notes, this.barLines);
    }

    _bindCanvasEvents() {
        const canvas = this.scoreRenderer.canvas;
        let isDragging = false;
        let dragNoteId = null;
        let dragStartX = 0;
        let dragStartIndex = -1;

        const getCanvasPos = (e) => {
            const rect = canvas.getBoundingClientRect();
            const x = (e.clientX || (e.touches && e.touches[0].clientX)) - rect.left;
            const y = (e.clientY || (e.touches && e.touches[0].clientY)) - rect.top;
            return { x, y };
        };

        canvas.addEventListener('mousedown', (e) => {
            const pos = getCanvasPos(e);
            const clickedNote = this.scoreRenderer.getNoteAt(pos.x, pos.y);
            const clickedBarLine = this.scoreRenderer.getBarLineAt(pos.x, pos.y);

            if (clickedNote) {
                this.setSelectedNote(clickedNote.id);
                isDragging = true;
                dragNoteId = clickedNote.id;
                dragStartX = pos.x;
                dragStartIndex = this.notes.findIndex(n => n.id === dragNoteId);
            } else if (clickedBarLine) {
                this.setSelectedBarLine(clickedBarLine.id);
            } else {
                const insertPos = this.scoreRenderer.getInsertPosition(pos.x);
                this.addNote(insertPos.index);
            }
        });

        canvas.addEventListener('mousemove', (e) => {
            if (!isDragging || !dragNoteId) return;
            const pos = getCanvasPos(e);
            const currentIndex = this.notes.findIndex(n => n.id === dragNoteId);
            if (currentIndex < 0) return;

            const insertPos = this.scoreRenderer.getInsertPosition(pos.x);
            if (insertPos.index !== currentIndex && insertPos.index !== currentIndex + 1) {
                const [note] = this.notes.splice(currentIndex, 1);
                const newIndex = insertPos.index > currentIndex ? insertPos.index - 1 : insertPos.index;
                this.notes.splice(Math.max(0, newIndex), 0, note);
                this._syncToRenderer();
                this._emit('notesChanged', this.notes);
            }
        });

        canvas.addEventListener('mouseup', () => {
            isDragging = false;
            dragNoteId = null;
        });

        canvas.addEventListener('mouseleave', () => {
            isDragging = false;
            dragNoteId = null;
        });

        canvas.addEventListener('dblclick', (e) => {
            const pos = getCanvasPos(e);
            const clickedNote = this.scoreRenderer.getNoteAt(pos.x, pos.y);
            if (clickedNote) {
                this.setSelectedNote(clickedNote.id);
                this._emit('noteAdded', clickedNote);
            }
        });
    }

    _bindKeyboardEvents() {
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

            if (e.key === 'Delete' || e.key === 'Backspace') {
                if (this.selectedNoteId) {
                    this.deleteSelectedNote();
                    e.preventDefault();
                } else if (this.selectedBarLineId) {
                    this.deleteSelectedBarLine();
                    e.preventDefault();
                }
            }

            if (e.key >= '1' && e.key <= '7') {
                this.setTool('pitch', parseInt(e.key));
            }

            if (e.key === '.') {
                this.setTool('dotted', !this.currentTool.dotted);
            }

            if (e.key === 'Escape') {
                this.clearSelection();
            }
        });
    }

    setTool(prop, value) {
        if (prop === 'octave') {
            this.currentTool.octave = value;
        } else {
            this.currentTool[prop] = value;
        }
    }

    getTool() {
        return { ...this.currentTool };
    }

    addNote(index) {
        const tool = this.currentTool;
        let duration = tool.duration;
        if (tool.dotted) {
            duration *= 1.5;
        }

        const newNote = {
            id: 'n_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            pitch: tool.pitch,
            octave: tool.octave,
            duration: duration,
            dotted: tool.dotted,
            tie: tool.tie
        };

        if (index === undefined || index >= this.notes.length) {
            this.notes.push(newNote);
        } else {
            this.notes.splice(Math.max(0, index), 0, newNote);
        }

        this.selectedNoteId = newNote.id;
        this.selectedBarLineId = null;
        this._syncToRenderer();
        this.scoreRenderer.setSelectedNote(newNote.id);
        this._emit('notesChanged', this.notes);
        this._emit('noteAdded', newNote);
        this._emit('selectionChanged', { type: 'note', id: newNote.id });

        return newNote;
    }

    addRest(index) {
        const tool = this.currentTool;
        let duration = tool.duration;
        if (tool.dotted) {
            duration *= 1.5;
        }

        const newNote = {
            id: 'n_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            pitch: 0,
            octave: 0,
            duration: duration,
            dotted: tool.dotted,
            tie: false
        };

        if (index === undefined || index >= this.notes.length) {
            this.notes.push(newNote);
        } else {
            this.notes.splice(Math.max(0, index), 0, newNote);
        }

        this.selectedNoteId = newNote.id;
        this.selectedBarLineId = null;
        this._syncToRenderer();
        this.scoreRenderer.setSelectedNote(newNote.id);
        this._emit('notesChanged', this.notes);
        this._emit('noteAdded', newNote);
        this._emit('selectionChanged', { type: 'note', id: newNote.id });

        return newNote;
    }

    addBarLine(position) {
        if (position === undefined) {
            let totalDuration = 0;
            this.notes.forEach(n => totalDuration += n.duration);
            position = totalDuration;
        }

        const exists = this.barLines.some(bl => Math.abs(bl.position - position) < 0.1);
        if (exists) return null;

        const newBarLine = {
            id: 'bl_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            position: position,
            type: 'single'
        };

        this.barLines.push(newBarLine);
        this.barLines.sort((a, b) => a.position - b.position);

        this.selectedBarLineId = newBarLine.id;
        this.selectedNoteId = null;
        this._syncToRenderer();
        this.scoreRenderer.setSelectedBarLine(newBarLine.id);
        this._emit('barLinesChanged', this.barLines);
        this._emit('selectionChanged', { type: 'barline', id: newBarLine.id });

        return newBarLine;
    }

    deleteSelectedNote() {
        if (!this.selectedNoteId) return;

        const index = this.notes.findIndex(n => n.id === this.selectedNoteId);
        if (index >= 0) {
            const deleted = this.notes.splice(index, 1)[0];
            this.selectedNoteId = null;
            this._syncToRenderer();
            this.scoreRenderer.clearSelection();
            this._emit('notesChanged', this.notes);
            this._emit('noteDeleted', deleted);
            this._emit('selectionChanged', null);
        }
    }

    deleteSelectedBarLine() {
        if (!this.selectedBarLineId) return;

        const index = this.barLines.findIndex(bl => bl.id === this.selectedBarLineId);
        if (index >= 0) {
            this.barLines.splice(index, 1);
            this.selectedBarLineId = null;
            this._syncToRenderer();
            this.scoreRenderer.clearSelection();
            this._emit('barLinesChanged', this.barLines);
            this._emit('selectionChanged', null);
        }
    }

    deleteNote(id) {
        const index = this.notes.findIndex(n => n.id === id);
        if (index >= 0) {
            const wasSelected = this.selectedNoteId === id;
            const deleted = this.notes.splice(index, 1)[0];
            if (wasSelected) {
                this.selectedNoteId = null;
                this.scoreRenderer.clearSelection();
            }
            this._syncToRenderer();
            this._emit('notesChanged', this.notes);
            this._emit('noteDeleted', deleted);
            if (wasSelected) {
                this._emit('selectionChanged', null);
            }
        }
    }

    updateNote(id, updates) {
        const note = this.notes.find(n => n.id === id);
        if (note) {
            Object.assign(note, updates);
            if (updates.dotted !== undefined && updates.duration === undefined) {
                const baseDuration = note.dotted ? note.duration / 1.5 : note.duration * 1.5;
                if (updates.dotted) note.duration = baseDuration;
            }
            this._syncToRenderer();
            this._emit('notesChanged', this.notes);
        }
    }

    setSelectedNote(id) {
        this.selectedNoteId = id;
        this.selectedBarLineId = null;
        this.scoreRenderer.setSelectedNote(id);
        this._emit('selectionChanged', { type: 'note', id });
    }

    setSelectedBarLine(id) {
        this.selectedBarLineId = id;
        this.selectedNoteId = null;
        this.scoreRenderer.setSelectedBarLine(id);
        this._emit('selectionChanged', { type: 'barline', id });
    }

    clearSelection() {
        this.selectedNoteId = null;
        this.selectedBarLineId = null;
        this.scoreRenderer.clearSelection();
        this._emit('selectionChanged', null);
    }

    getSelectedNote() {
        return this.notes.find(n => n.id === this.selectedNoteId) || null;
    }

    getNotes() {
        return [...this.notes];
    }

    getBarLines() {
        return [...this.barLines];
    }

    clearAll() {
        this.notes = [];
        this.barLines = [];
        this.selectedNoteId = null;
        this.selectedBarLineId = null;
        this._syncToRenderer();
        this.scoreRenderer.clearSelection();
        this._emit('notesChanged', this.notes);
        this._emit('barLinesChanged', this.barLines);
        this._emit('selectionChanged', null);
    }

    getTotalDuration() {
        return this.notes.reduce((sum, n) => sum + n.duration, 0);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = NoteEditor;
}
