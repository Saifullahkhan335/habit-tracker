import CallKit
import ExpoModulesCore

public class CallStateModule: Module {
  // CXCallObserver sees every call the system knows about — cellular, and
  // VoIP apps that report through CallKit — including one still ringing,
  // with no permission prompt. Held for the module's lifetime so its call
  // list stays current rather than being rebuilt on every tap.
  private let callObserver = CXCallObserver()

  public func definition() -> ModuleDefinition {
    Name("CallState")

    Function("isInCall") { () -> Bool in
      return self.callObserver.calls.contains { !$0.hasEnded }
    }
  }
}
