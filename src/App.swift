import AppKit
import UniformTypeIdentifiers
import WebKit

@main
final class EmberApp: NSObject, NSApplicationDelegate, NSWindowDelegate,
  WKScriptMessageHandler, WKNavigationDelegate
{
  private var window: NSWindow!
  private var web: WKWebView!
  private let benchmark = CommandLine.arguments.contains("--benchmark")
  private let galleryCheck = CommandLine.arguments.contains("--check-formation")
  private let checking = ["--smoke", "--benchmark", "--check-formation", "--measure-render"].contains { CommandLine.arguments.contains($0) }
  private let launchReport = CommandLine.arguments.contains("--launch-report")
  private let launchTime = ProcessInfo.processInfo.systemUptime
  private var testSave: String?
  private var testReloaded = false
  private var terminating = false

  static func main() {
    let app = NSApplication.shared
    let delegate = EmberApp()
    app.delegate = delegate
    app.setActivationPolicy(delegate.checking && !delegate.benchmark ? .accessory : .regular)
    withExtendedLifetime(delegate) { app.run() }
  }

  // Only hand JSON to the web view, and keep version 1 saves read-only.
  private func saveExpression(_ key: String, fallback: String = "null") -> String {
    let stored =
      checking ? (key == "runV2" ? testSave : nil) : UserDefaults.standard.string(forKey: key)
    guard let text = stored,
      let data = text.data(using: .utf8),
      let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
      let sanitized = try? JSONSerialization.data(withJSONObject: object)
    else { return fallback }
    return
      "JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('\(sanitized.base64EncodedString())'),c=>c.charCodeAt(0))))"
  }
  func applicationDidFinishLaunching(_ notification: Notification) {
    let screen = NSScreen.main!.visibleFrame
    let w = floor(min(screen.width * 0.95, (screen.height - 42) * 16/9, 1920)/16)*16
    window = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: w, height: w * 9/16),
      styleMask: [.titled, .closable, .resizable, .miniaturizable], backing: .buffered, defer: false
    )
    window.title = "烬誓  ·  永夜之门"
    window.backgroundColor = .black
    window.minSize = NSSize(width: 800, height: 530)
    window.collectionBehavior = [.fullScreenPrimary]
    window.isReleasedWhenClosed = false
    window.delegate = self
    window.center()
    let menu = NSMenu()
    let appItem = NSMenuItem()
    menu.addItem(appItem)
    let sub = NSMenu()
    sub.addItem(
      withTitle: "进入或退出全屏", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f"
    ).keyEquivalentModifierMask = [.command, .control]
    sub.addItem(withTitle: "隐藏烬誓", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
    sub.addItem(.separator())
    sub.addItem(withTitle: "关闭窗口", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
    sub.addItem(
      withTitle: "退出烬誓", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    appItem.submenu = sub
    NSApp.mainMenu = menu
    let config = WKWebViewConfiguration()
    config.mediaTypesRequiringUserActionForPlayback = []
    config.userContentController.add(self, name: "game")
    if checking { config.websiteDataStore = .nonPersistent() }
    let old = saveExpression("run", fallback: "{}")
    let saved = saveExpression(
      "runV2", fallback: checking ? "{schema:2,options:{muted:true}}" : "{}")
    var bootstrap = "window.legacyGameSave = \(old); window.localGameSave = \(saved);"
    if launchReport { bootstrap += "window.launchReport = true;" }
    if galleryCheck || (!checking && CommandLine.arguments.contains("--formation")) {
      bootstrap += "window.openHeroFormation = true;"
    }
    if !checking && CommandLine.arguments.contains("--gallery") {
      bootstrap += "window.openHeroGallery = true;"
    }
    if checking && !benchmark {
      bootstrap += """
        window.testErrors=[];window.testFrames=0;
        window.addEventListener('error',e=>testErrors.push(e.message+' at '+e.lineno+' '+e.colno));
        window.addEventListener('unhandledrejection',e=>testErrors.push(String(e.reason)));
        const queue=[]
        window.requestAnimationFrame=f=>queue.push(f)
        let testClock=0
        window.advanceCheck=(frames,step=83.333333)=>{
          for(let i=0;i<frames;i++){
            testFrames++
            const due=queue.splice(0)
            testClock+=step
            for(let f of due)f(testClock)
          }
        }
        """
    }
    config.userContentController.addUserScript(
      WKUserScript(source: bootstrap, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    web = WKWebView(frame: .zero, configuration: config)
    web.navigationDelegate = self
    web.allowsBackForwardNavigationGestures = false
    window.contentView = web
    if !checking || benchmark {
      window.makeKeyAndOrderFront(nil)
      window.makeFirstResponder(web)
      NSApp.activate(ignoringOtherApps: true)
    }
    guard let url = Bundle.main.url(forResource: "index", withExtension: "html") else {
      NSLog("Missing bundled game")
      exit(2)
    }
    web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
    if checking { DispatchQueue.main.asyncAfter(deadline: .now() + (benchmark ? 40 : 90)) { exit(2) } }
  }

  func userContentController(
    _ controller: WKUserContentController, didReceive message: WKScriptMessage
  ) {
    guard message.frameInfo.isMainFrame,
      message.frameInfo.request.url?.standardizedFileURL
        == Bundle.main.url(forResource: "index", withExtension: "html")?.standardizedFileURL
    else { return }
    if let archive = message.body as? [String: String], archive["action"] == "saveHero",
      let data = archive["data"]?.data(using: .utf8), data.count <= 3 * 1024 * 1024,
      let name = archive["name"]
    {
      exportHero(data, name: name)
      return
    }
    guard let input = message.body as? String else { return }
    if input.hasPrefix("boot ") {
      if launchReport {
        print(String(format: "%.3f", ProcessInfo.processInfo.systemUptime - launchTime), input)
        fflush(stdout)
      }
      return
    }
    if input == "loadHero" {
      importHero()
      return
    }
    if input == "fullscreen" {
      window.toggleFullScreen(nil)
      return
    }
    guard let bytes = input.data(using: .utf8), bytes.count < 4 * 1024 * 1024,
      let data = try? JSONSerialization.jsonObject(with: bytes) as? [String: Any],
      data["schema"] as? Int == 2, let runs = data["runs"] as? [String: Any]
    else { return }
    if checking {
      if !runs.isEmpty { testSave = input }
    } else {
      UserDefaults.standard.set(input, forKey: "runV2")
    }
  }

  private var checkArchive: Data?
  private func exportHero(_ data: Data, name: String) {
    if checking {
      checkArchive = data
      return
    }
    let panel = NSSavePanel()
    panel.title = "导出角色"
    panel.allowedContentTypes = [.json]
    panel.nameFieldStringValue = (name as NSString).lastPathComponent
    panel.beginSheetModal(for: window) { [weak self] result in
      guard result == .OK, let url = panel.url else { return }
      do {
        try data.write(to: url, options: .atomic)
        self?.web.evaluateJavaScript("window.fileStatus(true)")
      } catch { self?.web.evaluateJavaScript("window.fileStatus(false)") }
    }
  }
  private func receiveArchive(_ data: Data?) {
    var text = ""
    if let data, data.count <= 3 * 1024 * 1024 {
      text = String(data: data, encoding: .utf8) ?? ""
    }
    web.callAsyncJavaScript(
      "window.loadHeroFile(text)", arguments: ["text": text], in: nil, in: .page
    ) { _ in }
  }
  private func importHero() {
    if checking {
      receiveArchive(checkArchive)
      return
    }
    let panel = NSOpenPanel()
    panel.title = "选择烬誓角色存档"
    panel.allowedContentTypes = [.json]
    panel.canChooseDirectories = false
    panel.allowsMultipleSelection = false
    panel.beginSheetModal(for: window) { [weak self] result in
      guard result == .OK, let url = panel.url else { return }
      do {
        let file = try FileHandle(forReadingFrom: url)
        defer { try? file.close() }
        let data = try file.read(upToCount: 3 * 1024 * 1024 + 1)
        self?.receiveArchive(data)
      } catch { self?.receiveArchive(nil) }
    }
  }
  private func snapshot(_ path: String) {
    web.takeSnapshot(with: nil) { img, error in
      guard let data = img?.tiffRepresentation, let bitmap = NSBitmapImageRep(data: data),
        let jpeg = bitmap.representation(using: .jpeg, properties: [.compressionFactor: 0.95])
      else { exit(1) }
      do {
        try jpeg.write(to: URL(fileURLWithPath: path))
        exit(0)
      } catch {
        print(error)
        exit(1)
      }
    }
  }

  // Read back a rendered pixel at the end of each short batch. This makes
  // the measured interval include actual WebGL completion. It does not
  // measure presentation, the display refresh rate, or compositor latency.
  private func measureRenderCost(_ webView: WKWebView) {
    webView.callAsyncJavaScript(
      """
      await window.gameLoaded
      const main=document.querySelector('main')
      const gl=document.querySelector('#realm').getContext('webgl2')
      if (!gl||main.dataset.engine!=="3d")throw Error("No 3D engine")
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pixel=new Uint8Array(4)
      const key=(code,down=true)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
      const act=a=>document.querySelector('button[data-act="'+a+'"]').click()
      act("pick:0")
      act("new")
      const read=()=>{
        gl.readPixels(Math.floor(w*.5),Math.floor(h*.537),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        return pixel[0]+pixel[1]*256+pixel[2]*65536
      }
      advanceCheck(6,1000/60)
      key("KeyJ"); key("KeyW")
      advanceCheck(38,1000/60)
      read()
      const colors=new Set()
      let ticks=0
      const work=(batches,depth)=>{
        const costs=[]
        for(let i=0;i<batches;i++){
          const start=performance.now()
          for(let j=0;j<depth;j++){
            if(ticks%41===0){
              const k=["KeyQ","KeyE","KeyR","Space","KeyF"][Math.floor(ticks/41)%5]
              key(k); key(k,false)
            }
            advanceCheck(1,1000/60)
            ticks++
          }
          colors.add(read())
          costs.push((performance.now()-start)/depth)
        }
        costs.sort((a,b)=>a-b)
        const round=n=>Number(n.toFixed(3))
        return {batch:depth,frames:batches*depth,
          meanMs:round(costs.reduce((a,b)=>a+b,0)/batches),
          medianMs:round(costs[Math.floor(.5*batches)]),
          p95Ms:round(costs[Math.floor(.95*batches)])}
      }
      const serial=work(180,1),batched=work(80,4)
      key("KeyJ",false);key("KeyW",false)
      if(gl.isContextLost()||gl.getError()||testErrors.length||colors.size<8||main.dataset.screen!=="fight")
        throw Error("Render check failed "+colors.size+" "+testErrors.join(" "))
      return JSON.stringify({buffer:[w,h],sample:"WebGL readback; excludes display",serial,batched,colors:colors.size,
         status:document.querySelector(".qcount").textContent,visibility:document.visibilityState})
      """, arguments: [:], in: nil, in: .page
    ) { result in
      guard case .success(let value) = result, let stats = value as? String
      else { print(result); exit(1) }
      print(stats)
      exit(0)
    }
  }


  private func checkFormation(_ webView: WKWebView) {
    webView.callAsyncJavaScript(
      """
      await window.gameLoaded
      const main=document.querySelector("main")
      if(main.dataset.engine!=="3d" || main.dataset.screen!=="inspect")throw Error("Wrong view")
      const canvas=document.querySelector("#realm"),gl=canvas.getContext("webgl2")
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
      const act=a=>document.querySelector('button[data-act="'+a+'"]').click()
      const roster=[...document.querySelectorAll(".company-name")].map(b=>b.innerText.trim())
      if(roster.length!==5)throw Error("Missing party")
      function sample(){
        advanceCheck(1)
        const pixels=new Uint8Array(w*h*4), light=[0,0,0,0,0]
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        for(let i=0;i<5;i++){
          const mid=w/2+h/900*3.085*[-166,-86,0,85,167][i]
          for(let y=Math.floor(h*.32);y<h*.74;y+=4)
            for(let x=Math.floor(mid-h*.062);x<mid+h*.062;x+=4){
              const k=(y*w+x)*4
              light[i]+=pixels[k]+pixels[k+1]+pixels[k+2]
            }
        }
        return light
      }
      advanceCheck(3)
      const before=sample()
      advanceCheck(3)
      const after=sample()
      if(after.some((q,i)=>q<4096||q===before[i]))throw Error("Missing moving actor "+after)
      act("look:1")
      act("playback:slow")
      act("move:4")
      advanceCheck(14)
      act("playback:pause")
      const hold=sample().join()
      if(hold!==sample().join())throw Error("Frozen pose drift")
      act("playback:next")
      if(hold===sample().join())throw Error("No frame advance")
      act("formation")
      advanceCheck(4)
      if(!gl||gl.isContextLost()||gl.getError()||testErrors.length)throw Error(testErrors.join(" "))
      return "formation "+w+"x"+h+" "+roster.join(" / ")+" | "+after.join(" ")+" | held and stepped"
      """, arguments: [:], in: nil, in: .page
    ) { result in
      print(result)
      guard case .success(let value) = result, let state = value as? String,
        state.hasPrefix("formation "), state.hasSuffix("held and stepped")
      else { exit(1) }
      if CommandLine.arguments.contains("--check-image") {
        self.snapshot("checks/native-formation.jpg")
      } else { exit(0) }
    }
  }


  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    guard checking else { return }
    if galleryCheck { checkFormation(webView); return }
    if CommandLine.arguments.contains("--measure-render") { measureRenderCost(webView); return }
    if benchmark {
      webView.callAsyncJavaScript(
        """
        await window.gameLoaded
        const click=a=>document.querySelector('button[data-act="'+a+'"]').click()
        const key=(code,down=true)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
        const next=()=>new Promise(r=>requestAnimationFrame(r))
        click('pick:0');click('new')
        await new Promise(r=>setTimeout(r,1250))
        const gl=document.querySelector('#realm').getContext('webgl2')
        let start=await next(),last=start,ms=[],slot=-1,failures=0,queue=[],peak=0
        key('KeyJ'); key('KeyW')
        while(last-start<11000){
          const now=await next()
          ms.push(now-last);last=now
          let i=Math.floor((now-start)/720)
          if(i!==slot){
            slot=i
            const code=['KeyQ','KeyE','KeyR','KeyF','Space'][i%5]
            key(code);key(code,false)
          }
          while(queue.length){
            const state=gl.clientWaitSync(queue[0],0,0)
            if(state===gl.TIMEOUT_EXPIRED)break
            if(state===gl.WAIT_FAILED)failures++
            gl.deleteSync(queue.shift())
          }
          queue.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0))
          peak=Math.max(peak,queue.length)
        }
        ms.sort((a,b)=>a-b)
        if(document.querySelector('main').dataset.screen!=='fight'||failures||gl.getError())throw Error('Benchmark interrupted')
        return JSON.stringify({size:[gl.drawingBufferWidth,gl.drawingBufferHeight],viewport:[innerWidth,innerHeight],frames:ms.length,fps:1000*ms.length/(last-start),p95:ms[Math.floor(.95*ms.length)],long:ms.filter(x=>x>34).length,peak,kills:document.querySelector('.qcount').textContent})
        """, arguments: [:], in: nil, in: .page
      ) { result in
        print(result)
        guard case .success = result else { exit(1) }
        exit(0)
      }
      return
    }
    if testReloaded {
      webView.callAsyncJavaScript(
        """
        await window.gameLoaded
        const v=window.localGameSave
        if(v.schema!==2||v.h!==3||!v.runs?.['3-0']||v.runs['3-0'].time<0.45)return 'load failed'
        if(!document.querySelector('.chosen[data-act="pick:3"]'))return 'selection lost'
        const act=a=>document.querySelector('button[data-act="'+a+'"]').click()
        act('records')
        act('export:3-0')
        const received=await new Promise(resolve=>{
           const real=window.loadHeroFile
           window.loadHeroFile=payload=>{real(payload);resolve(payload.length)}
           act('import')
        })
        if(!received||document.querySelector('main').dataset.screen!=='importing')return 'restore preview failed'
        act('restore')
        act('challenges')
        if(document.querySelectorAll('.duel').length!==5)return 'boss selection failed'
        act('duel:4')
        if(document.querySelector('#bossbar').hidden)return 'challenge failed'
        act('pause')
        act('challenges')
        act('menu')
        act('new')
        const count=document.querySelector('.qcount').textContent
        if(!count.endsWith('击杀 '+v.runs['3-0'].kills))return 'wrong imported progress'
        return document.querySelector('main').dataset.screen+' '+count+' | restored '+received+' characters'
        """, arguments: [:], in: nil, in: .page
      ) { result in
        print("Reload", result)
        guard case .success(let value) = result, let state = value as? String,
          state.hasPrefix("fight ")
        else { exit(1) }
        if CommandLine.arguments.contains("--check-image") {
          self.snapshot("checks/native.jpg")
        } else {
          exit(0)
        }
      }
      return
    }
    webView.callAsyncJavaScript(
      """
      const main=document.querySelector('main')
      await window.gameLoaded
      const act=a=>document.querySelector('[data-act="'+a+'"]').click()
      const down=code=>window.dispatchEvent(new KeyboardEvent('keydown',{code}))
      const up=code=>window.dispatchEvent(new KeyboardEvent('keyup',{code}))
      if(main.dataset.ready!=='yes')return 'Artwork failed to load'
      if(main.dataset.engine!=='3d')return 'WebGL unavailable'
      const display=document.querySelector('#realm')
      const gl=display.getContext('webgl2')
      if(!gl||gl.isContextLost())return '3D context lost'
      act('pick:3'); act('new')
      down('KeyJ');down('KeyQ');up('KeyQ')
      advanceCheck(7)
      down('KeyR');up('KeyR')
      advanceCheck(37)
      up('KeyJ')
      const state=main.dataset.screen
      const kills=document.querySelector('.qcount').textContent
      const clock=document.querySelector('.cornerName div').textContent
      down('KeyB'); up('KeyB')
      const bag=main.dataset.screen==='bag'&&!!document.querySelector('.inventory')
      down('Escape');up('Escape')
      down('KeyM');up('KeyM')
      const map=!!document.querySelector('#chart')
      down('Escape');up('Escape')
      window.flushGame()
      if(gl.getError()!==gl.NO_ERROR)return 'WebGL error'
      return [state,kills,clock,display.width+'x'+display.height,document.visibilityState,testFrames,testErrors.slice(0,3).join(' '),bag,map,main.dataset.screen].join(' | ')
      """, arguments: [:], in: nil, in: .page
    ) { result in
      print(result)
      guard case .success(let value) = result, let s = value as? String,
        s.hasPrefix("fight | "), s.contains("击杀"), !s.contains("击杀 0 |"), !s.contains("00:00"),
        s.contains(" | 44 |  | "), s.hasSuffix("true | true | fight"), self.testSave != nil
      else { exit(1) }
      self.testReloaded = true
      let controller = self.web.configuration.userContentController
      controller.removeAllUserScripts()
      let data = self.saveExpression("runV2")
      controller.addUserScript(
        WKUserScript(
          source: "window.legacyGameSave={};window.localGameSave=" + data + ";",
          injectionTime: .atDocumentStart, forMainFrameOnly: true))
      self.web.reload()
    }
  }

  func windowWillClose(_ notification: Notification) {
    if checking { exit(3) }
  }

  private var showingRetry = false
  private func offerReload() {
    if checking { exit(2) }
    guard !showingRetry, !terminating, window.isVisible else { return }
    showingRetry = true
    let alert = NSAlert()
    alert.messageText = "游戏画面加载中断"
    alert.informativeText = "可重新载入游戏，并从最近一次存档继续。"
    alert.addButton(withTitle: "重新载入")
    alert.addButton(withTitle: "退出游戏")
    alert.beginSheetModal(for: window) { [weak self] result in
      guard let self else { return }
      self.showingRetry = false
      if result == .alertFirstButtonReturn {
        // Relaunch the document with the latest saved checkpoint.
        let content = self.web.configuration.userContentController
        content.removeAllUserScripts()
        let saved = self.saveExpression("runV2", fallback: "{}")
        let legacy = self.saveExpression("run", fallback: "{}")
        content.addUserScript(WKUserScript(
          source: "window.localGameSave=" + saved + ";window.legacyGameSave=" + legacy + ";",
          injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if let url = Bundle.main.url(forResource: "index", withExtension: "html") {
          self.web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
      } else { NSApp.terminate(nil) }
    }
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { offerReload() }
  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
    if (error as NSError).code != NSURLErrorCancelled { offerReload() }
  }
  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    if (error as NSError).code != NSURLErrorCancelled { offerReload() }
  }

  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    guard !checking, !terminating, web != nil else { return .terminateNow }
    terminating = true
    func finish() {
      if self.terminating {
        self.terminating = false
        sender.reply(toApplicationShouldTerminate: true)
      }
    }
    web.evaluateJavaScript("window.flushGame?.()") { _, _ in finish() }
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { finish() }
    return .terminateLater
  }
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}
