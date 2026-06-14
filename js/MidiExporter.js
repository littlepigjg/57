class MidiExporter {
    constructor(options = {}) {
        this.key = options.key || 'G';
        this.tempo = options.tempo || 120;
        this.timeSignature = options.timeSignature || '4/4';

        this.noteSemitoneMap = {
            1: 0,
            2: 2,
            3: 4,
            4: 5,
            5: 7,
            6: 9,
            7: 11
        };

        this.keySemitoneOffset = {
            'C': 0,
            'D': 2,
            'E': 4,
            'F': 5,
            'G': 7,
            'A': 9,
            'B': 11
        };
    }

    setKey(key) {
        this.key = key;
    }

    setTempo(tempo) {
        this.tempo = tempo;
    }

    setTimeSignature(sig) {
        this.timeSignature = sig;
    }

    _getMidiNoteNumber(pitch, octave) {
        if (pitch === 0) return -1;

        const baseSemitone = this.noteSemitoneMap[pitch] || 0;
        const keyOffset = this.keySemitoneOffset[this.key] || 0;
        const octaveOffset = (octave || 0) * 12;

        const C4Midi = 60;
        return C4Midi + keyOffset + baseSemitone + octaveOffset;
    }

    _writeVariableLength(value) {
        let buffer = [];
        let v = value;

        buffer.push(v & 0x7F);
        v >>= 7;

        while (v > 0) {
            buffer.push(0x80 | (v & 0x7F));
            v >>= 7;
        }

        return buffer.reverse();
    }

    _writeInt16(value) {
        return [
            (value >> 8) & 0xFF,
            value & 0xFF
        ];
    }

    _writeInt32(value) {
        return [
            (value >> 24) & 0xFF,
            (value >> 16) & 0xFF,
            (value >> 8) & 0xFF,
            value & 0xFF
        ];
    }

    _writeString(str) {
        const bytes = [];
        for (let i = 0; i < str.length; i++) {
            bytes.push(str.charCodeAt(i) & 0xFF);
        }
        return bytes;
    }

    _buildHeaderChunk(numTracks) {
        const header = [];

        header.push(...this._writeString('MThd'));
        header.push(...this._writeInt32(6));

        const format = numTracks > 1 ? 1 : 0;
        header.push(...this._writeInt16(format));

        header.push(...this._writeInt16(numTracks));

        const ticksPerQuarterNote = 480;
        header.push(...this._writeInt16(ticksPerQuarterNote));

        return header;
    }

    _buildTempoTrack() {
        const events = [];

        const microsecondsPerQuarterNote = Math.round(60000000 / this.tempo);
        events.push(0);
        events.push(0xFF, 0x51, 0x03);
        events.push(
            (microsecondsPerQuarterNote >> 16) & 0xFF,
            (microsecondsPerQuarterNote >> 8) & 0xFF,
            microsecondsPerQuarterNote & 0xFF
        );

        const [numerator, denominator] = this.timeSignature.split('/').map(n => parseInt(n));
        const denominatorExp = Math.log2(denominator);
        events.push(0);
        events.push(0xFF, 0x58, 0x04);
        events.push(numerator, denominatorExp, 24, 8);

        const keyMap = {
            'C': 0, 'D': 2, 'E': 4, 'F': -1, 'G': 1, 'A': 3, 'B': 5
        };
        const sf = keyMap[this.key] || 0;
        events.push(0);
        events.push(0xFF, 0x59, 0x02);
        events.push(sf >= 0 ? sf : 0x100 + sf, 0);

        events.push(0);
        events.push(0xFF, 0x2F, 0x00);

        return this._buildTrackChunk(events);
    }

    _buildNoteTrack(notes) {
        const events = [];
        const ticksPerQuarterNote = 480;

        let totalTicks = 0;

        events.push(0);
        events.push(0xFF, 0x03);
        const nameBytes = this._writeString('简谱旋律');
        events.push(nameBytes.length, ...nameBytes);

        events.push(0);
        events.push(0xB0, 0x00, 0x00);

        events.push(0);
        events.push(0xC0, 0x00);

        for (let i = 0; i < notes.length; i++) {
            const note = notes[i];
            const durationTicks = Math.round(note.duration * ticksPerQuarterNote);

            if (note.pitch === 0) {
                totalTicks += durationTicks;
                continue;
            }

            const midiNote = this._getMidiNoteNumber(note.pitch, note.octave);
            if (midiNote < 0 || midiNote > 127) continue;

            const velocity = note.tie ? 0 : 80;

            if (totalTicks === 0) {
                events.push(0);
            } else {
                events.push(...this._writeVariableLength(totalTicks));
            }
            events.push(0x90, midiNote, velocity > 0 ? velocity : 1);
            totalTicks = 0;

            events.push(...this._writeVariableLength(durationTicks));
            events.push(0x80, midiNote, 0);
        }

        if (totalTicks > 0) {
            events.push(...this._writeVariableLength(totalTicks));
            events.push(0x90, 60, 0);
        }

        events.push(0);
        events.push(0xFF, 0x2F, 0x00);

        return this._buildTrackChunk(events);
    }

    _buildTrackChunk(trackData) {
        const chunk = [];

        chunk.push(...this._writeString('MTrk'));
        chunk.push(...this._writeInt32(trackData.length));
        chunk.push(...trackData);

        return chunk;
    }

    export(notes) {
        const midiNotes = notes || [];

        const headerChunk = this._buildHeaderChunk(2);
        const tempoTrack = this._buildTempoTrack();
        const noteTrack = this._buildNoteTrack(midiNotes);

        const midiData = [
            ...headerChunk,
            ...tempoTrack,
            ...noteTrack
        ];

        return new Uint8Array(midiData);
    }

    exportToBlob(notes) {
        const data = this.export(notes);
        return new Blob([data], { type: 'audio/midi' });
    }

    download(notes, filename) {
        const blob = this.exportToBlob(notes);
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = filename || '简谱导出_' + Date.now() + '.mid';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = MidiExporter;
}
