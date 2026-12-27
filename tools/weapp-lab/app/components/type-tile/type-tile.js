Component({
  properties: {
    text: String,
    lang: { type: String, value: 'en' },
    state: { type: String, value: 'idle' },
    tid: String
  },
  data: { taps: 0 },
  lifetimes: { attached() { this.setData({ taps: 0 }) } },
  methods: {
    onTap() {
      this.setData({ taps: this.data.taps + 1 })
      this.triggerEvent('pick', { id: this.properties.tid })
    }
  }
})
