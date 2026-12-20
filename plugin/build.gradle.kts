plugins {
  java
}

version = "1.1.0"

repositories {
  mavenCentral()
  maven("https://repo.papermc.io/repository/maven-public/")
  maven("https://repo.opencollab.dev/main/")
}

dependencies {
  compileOnly("io.papermc.paper:paper-api:26.3.build.277-stable")
  compileOnly("org.geysermc.geyser:api:2.12.1-SNAPSHOT")
  testImplementation("com.google.code.gson:gson:2.14.0")
  testImplementation("org.junit.jupiter:junit-jupiter:5.13.4")
  testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.test {
  useJUnitPlatform()
}

java {
  toolchain.languageVersion.set(JavaLanguageVersion.of(25))
}

tasks.processResources {
  filesMatching("plugin.yml") {
    expand("version" to project.version)
  }
}
