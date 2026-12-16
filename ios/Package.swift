// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "MagieCore",
    platforms: [.iOS(.v17), .macOS(.v13)],
    products: [.library(name: "MagieCore", targets: ["MagieCore"])],
    targets: [
        .target(name: "MagieCore", resources: [.process("Resources")]),
        .testTarget(name: "MagieCoreTests", dependencies: ["MagieCore"])
    ]
)
