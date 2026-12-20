JAVA_HOME ?= /usr/lib/jvm/java-25-openjdk
export JAVA_HOME

GRADLE := gradle

.PHONY: build clean test rebuild check-java

build clean test: check-java
	$(GRADLE) $@

rebuild: check-java
	$(GRADLE) clean build

check-java:
	@test -x "$(JAVA_HOME)/bin/javac" || { \
	  echo "No JDK found at $(JAVA_HOME). Install JDK 25 or set JAVA_HOME to its location." >&2; \
	  exit 1; \
	}
	@test -r "$(JAVA_HOME)/conf/security/java.security" || { \
	  echo "Cannot read $(JAVA_HOME)/conf/security/java.security. Set JAVA_HOME to a complete JDK 25 installation." >&2; \
	  exit 1; \
	}
