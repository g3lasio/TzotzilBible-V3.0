import ExpoModulesCore
import WidgetKit

/// Puente mínimo hacia el App Group compartido con el widget de
/// MAYORDOMO: expone la ruta del contenedor del grupo (donde la app
/// escribe devocional-widget.json) y permite pedir a WidgetKit que
/// recargue las líneas de tiempo tras cada escritura.
public class AppGroupBridgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AppGroupBridge")

    Function("containerPath") { (groupId: String) -> String? in
      return FileManager.default
        .containerURL(forSecurityApplicationGroupIdentifier: groupId)?.path
    }

    Function("reloadAllWidgets") {
      if #available(iOS 14.0, *) {
        WidgetCenter.shared.reloadAllTimelines()
      }
    }
  }
}
