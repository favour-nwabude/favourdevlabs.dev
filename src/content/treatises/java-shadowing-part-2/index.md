---
title: "Same Name, Different Scope: How Java Decides Which Declaration Wins"
description: "How JLS SE 25 §6.4.1 decides which declaration wins when a name repeats across blocks, lambdas, pattern variables and imports."
pubDate: 2026-12-16
tags: ["java", "jls"]
draft: false
---

[Part 1](https://favourdevlabs.dev/treatises/java-shadowing-part-1/) ended on a refusal. Java would not let us reuse a name inside the same scope, and the compiler told us so in one blunt line: *variable x is already defined*. It is easy to read that line as a scolding.

Part 2 starts from the question that refusal leaves behind: **what if the two names are not in the same scope?** Is Java still unhappy? The honest answer is "it depends", and the "depends" is exact. Some repeated names are welcome, some are errors, and when two names do meet, the language has a precise rule for which one wins. By the end you will be able to predict the result before you press Enter. I also think you will see that every "no" in these two parts has a reason behind it. We begin!

## Running the Examples

I saved each listing as `Name.java` in proot-distro Ubuntu inside Termux, then compiled and ran it with `javac` and `java`. Passing the `.java` file to `javac` compiles it to a `.class` file; `java Name` runs the class by its name, without an extension. A clean `javac` run prints nothing. When a listing is meant to fail, `javac` prints the error followed by `1 error`, and there is nothing to run. [Part 1](https://favourdevlabs.dev/treatises/java-shadowing-part-1/) explains this in more detail.

Two version requirements: pattern variables (Section 3) need Java 16 or newer, and `import module` (Section 4, Listing 14) needs Java 25 or newer. Every other listing works on older versions too.

## Five words we will use all the time

- **Scope**: the part of the program text where a declaration can be used by its simple name.
- **Simple name**: one identifier, like `i`. A **qualified name** has dots, like `Fields.count`.
- **Shadow**: a declaration shadows another when both have the same name, both are in scope at the same point, and there the simple name means the newer one. The older one can no longer be reached by its simple name.
- **Compile-time error**: `javac` (the Java compiler) refuses to produce a `.class` file.
- **Compilation unit**: the source text `javac` compiles in one go. For us, one `.java` file.

## What Part 1 gave us

In [Part 1](https://favourdevlabs.dev/treatises/java-shadowing-part-1/), five kinds of declarations can only be used by their simple name, never a qualified one: a **local variable**, a **formal parameter**, an **exception parameter**, a **local class** and a **local interface**. The reason is simple. If a second declaration could reuse the name inside their scope, the original would become unreachable, and the Java Language Specification (JLS) calls that "an undesirable outcome".

So `javac` refuses. The one way out is to put the new declaration inside a class or interface (local or anonymous) that sits within the scope of the original. That nested class acts as a shield.

Everything in Part 1 happened in **one scope**. Part 2 is about what happens when the scopes differ, and it covers four places: blocks, lambdas, pattern variables and imports.

## 1. Same name, separate scopes

The scope of a local variable is the rest of the block it was declared in, starting from its own initializer. A variable declared in the header of a `for` loop is scoped to that whole `for` statement: the header and the body.

**Listing 1**

```java
// TwoLoops.java
public class TwoLoops {
    public static void main(String[] args) {
        for (int i = 0; i < 2; i++) {
            System.out.println("first " + i);
        }
        for (int i = 0; i < 2; i++) {
            System.out.println("second " + i);
        }
    }
}
```

```text
$ javac TwoLoops.java
$ java TwoLoops
first 0
first 1
second 0
second 1
```

It compiles. The two `for` statements are two scopes that never overlap. Notice *why*. The compiler does not run your program; it reads your text. When it reaches the second `for`, the scope of the first `i` has already ended, so no `i` is in scope and nothing can clash. This has nothing to do with memory or with the order of execution.

Now put the second loop *inside* the first.

**Listing 2**

```java
// NestedLoops.java
public class NestedLoops {
    public static void main(String[] args) {
        for (int i = 0; i < 2; i++) {
            for (int i = 0; i < 2; i++) {
                System.out.println(i);
            }
        }
    }
}
```

```text
$ javac NestedLoops.java
NestedLoops.java:4: error: variable i is already defined in method main(String[])
            for (int i = 0; i < 2; i++) {
                     ^
1 error
```

> **Reading javac's message.** javac prints the name (`i`) and the method it is in, and its caret marks the *second* declaration, the one that broke the rule. It does not tell you which earlier declaration it collides with, or what kind of declaration that was: a local variable, a parameter, a lambda parameter or a pattern variable. You have to look back up the method and find it yourself. Part 1 showed the same thing with the `catch` parameter.

Both listings reuse `i`. The only difference is whether the first `i` is still alive when the second one appears. Figure 1 shows it.

**Figure 1a. Two separate rooms: compiles**

<figure style="margin:1.5rem 0"><svg width="100%" viewBox="0 0 380 166" role="img" style="display:block;max-width:100%;height:auto" xmlns="http://www.w3.org/2000/svg"><title>Two separate rooms</title><desc>Two for loops side by side, each declaring int i. They are separate scopes, so it compiles.</desc><rect x="16" y="16" width="164" height="84" rx="8" fill="#111113" stroke="#b8964a" stroke-width="1"/><text x="32" y="42" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="500" fill="#f0ebe0" dominant-baseline="central">for 1</text><text x="32" y="72" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#ddd8cc" dominant-baseline="central">int i</text><rect x="200" y="16" width="164" height="84" rx="8" fill="#111113" stroke="#b8964a" stroke-width="1"/><text x="216" y="42" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="500" fill="#f0ebe0" dominant-baseline="central">for 2</text><text x="216" y="72" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#ddd8cc" dominant-baseline="central">int i</text><text x="16" y="128" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#9a9588" dominant-baseline="central">The first i is gone before</text><text x="16" y="148" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#9a9588" dominant-baseline="central">the second i is declared.</text></svg></figure>

**Figure 1b. One room inside another: error**

<figure style="margin:1.5rem 0"><svg width="100%" viewBox="0 0 380 190" role="img" style="display:block;max-width:100%;height:auto" xmlns="http://www.w3.org/2000/svg"><title>One room inside another</title><desc>A for loop nested inside another for loop, both declaring int i. The outer i is still alive, so it is an error.</desc><rect x="16" y="16" width="348" height="158" rx="8" fill="#111113" stroke="#7a6330" stroke-width="1"/><text x="32" y="42" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="500" fill="#f0ebe0" dominant-baseline="central">for 1</text><text x="32" y="64" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#9a9588" dominant-baseline="central">int i: alive in this room</text><rect x="32" y="80" width="316" height="78" rx="8" fill="#09090a" stroke="#cf6f68" stroke-width="1.2"/><text x="48" y="106" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="500" fill="#f0ebe0" dominant-baseline="central">for 2</text><text x="332" y="106" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="500" fill="#cf6f68" text-anchor="end" dominant-baseline="central">error</text><text x="48" y="134" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#ddd8cc" dominant-baseline="central">int i: the outer i is still alive</text></svg></figure>

Each box is a scope, a room where its variable lives. A box inside another box is a scope nested inside it. This gives you one question to ask at every new declaration:

> **Is a local variable, parameter or pattern variable with this name still alive right here, in the same class?** If yes, it is an error. If no, it is fine.

> **Draw it yourself:** redraw Figures 1a and 1b from memory. Then draw a third picture: put a thick wall around the inner room of Figure 1b and label it "anonymous class". Predict: error or OK? (It is OK. That wall is the shield from Part 1.)

### A parameter or a local variable may shadow a field

At the start of Part 1, we saw `this.first = first;` compile, while redeclaring a method's parameter inside its body did not. Here is why the first one is allowed. A **field** is a variable declared in the class itself, and a parameter may reuse a field's name.

**Listing 3**

```java
// Box.java
public class Box {
    int size;

    Box(int size) {
        this.size = size;
    }

    public static void main(String[] args) {
        Box b = new Box(5);
        System.out.println(b.size);
    }
}
```

```text
$ javac Box.java
$ java Box
5
```

Inside the constructor, the simple name `size` means the parameter. The field is still there, and `this.size` reaches it. The same is true for a local variable:

**Listing 4**

```java
// Fields.java
public class Fields {
    static int count = 10;

    public static void main(String[] args) {
        int count = 0;
        System.out.println("count = " + count);
        System.out.println("Fields.count = " + Fields.count);
    }
}
```

```text
$ javac Fields.java
$ java Fields
count = 0
Fields.count = 10
```

Here the field is reached with a qualified name, `Fields.count`. For an instance field, you write `this.count`.

Why is this allowed, when a local variable cannot reuse another local variable's name? The JLS gives a practical reason: forbidding it would be impractical, because if a superclass later gained a new field, every subclass with a local variable of that name would break and have to rename it. And a shadowed field can still be reached by a qualified name, while a shadowed local variable can never be reached again. That is exactly the difference between the two cases.

## 2. Lambda expressions

A **lambda expression** is a short, unnamed method that you write right where you need it:

```java
(int a, int b) -> a + b
```

Left of `->` are the inputs (the formal parameters). The arrow reads "goes to". Right of it is the body. Java accepts a lambda only where it expects a **functional interface**: an interface with exactly one abstract method, such as `Runnable`.

Now the key design fact. When lambdas were added, the designers had two choices. One was to treat a lambda like a new class: a fresh level where every outer name could be reused. The other was to treat it like a block or a `catch` clause: the same level as the code around it. Java took the second path (the JLS calls it the "local" strategy). Everything below follows from that.

**Rule 1: a local variable inside a lambda body cannot reuse the name of a local variable or parameter in scope outside it.**

**Listing 5**

```java
// LambdaA.java
public class LambdaA {
    public static void main(String[] args) {
        int x = 1;
        Runnable r = () -> {
            int x = 2;
        };
    }
}
```

```text
$ javac LambdaA.java
LambdaA.java:5: error: variable x is already defined in method main(String[])
            int x = 2;
                ^
1 error
```

Notice that javac says `in method main(String[])`, not "in lambda". That fits the local strategy: for the compiler, the lambda body shares the level of the method around it. As in Section 1, javac names only the second declaration, so you have to find the first `x` yourself.

**Rule 2: a lambda parameter cannot reuse the name of a local variable or parameter in scope outside it.**

**Listing 6**

```java
// LambdaB.java
import java.util.function.IntUnaryOperator;

public class LambdaB {
    public static void main(String[] args) {
        int x = 1;
        IntUnaryOperator f = x -> x + 1;
    }
}
```

```text
$ javac LambdaB.java
LambdaB.java:6: error: variable x is already defined in method main(String[])
        IntUnaryOperator f = x -> x + 1;
                             ^
1 error
```

(`IntUnaryOperator` is a functional interface that takes an `int` and returns an `int`.)

**Rule 3: a local variable inside the lambda body cannot reuse the name of that lambda's own parameter.**

**Listing 7**

```java
// LambdaC.java
import java.util.function.IntUnaryOperator;

public class LambdaC {
    public static void main(String[] args) {
        IntUnaryOperator f = x -> {
            int x = 2;
            return x;
        };
    }
}
```

```text
$ javac LambdaC.java
LambdaC.java:6: error: variable x is already defined in method main(String[])
            int x = 2;
                ^
1 error
```

**Rule 4: the way out is the same as in Part 1: a class or interface declared inside the lambda body.** And, just like in a normal method, a lambda parameter *can* shadow a field.

**Listing 8**

```java
// LambdaOk.java
import java.util.function.IntUnaryOperator;

public class LambdaOk {
    static int x = 100;

    public static void main(String[] args) {
        IntUnaryOperator f = x -> x + 1;
        System.out.println(f.applyAsInt(1));

        int y = 1;
        Runnable r = () -> {
            Runnable inner = new Runnable() {
                public void run() {
                    int y = 2;
                    System.out.println("inner y = " + y);
                }
            };
            inner.run();
        };
        r.run();
        System.out.println("outer y = " + y);
    }
}
```

```text
$ javac LambdaOk.java
$ java LambdaOk
2
inner y = 2
outer y = 1
```

The first line prints `2`, not `101`: the lambda parameter `x` shadowed the field `x`. The inner `y` lives in an anonymous class (a class with no name, created on the spot), so it is allowed to repeat the outer `y`.

Figure 2 puts the whole picture in one place.

**Figure 2. Where a name can be reused**

<figure style="margin:1.5rem 0"><svg width="100%" viewBox="0 0 380 352" role="img" style="display:block;max-width:100%;height:auto" xmlns="http://www.w3.org/2000/svg"><title>Where a name can be reused</title><desc>Class Demo contains method main. Inside main, a dashed lambda body where redeclaring y is an error, and a solid anonymous class where redeclaring y is allowed.</desc><rect x="16" y="16" width="348" height="262" rx="10" fill="#111113" stroke="#46443e" stroke-width="1"/><text x="32" y="40" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="500" fill="#f0ebe0" dominant-baseline="central">class Demo</text><text x="32" y="58" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#9a9588" dominant-baseline="central">field x</text><rect x="32" y="72" width="316" height="190" rx="8" fill="#09090a" stroke="#7a6330" stroke-width="1"/><text x="48" y="96" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="500" fill="#f0ebe0" dominant-baseline="central">method main</text><text x="48" y="114" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#ddd8cc" dominant-baseline="central">int y = 1</text><rect x="48" y="126" width="284" height="58" rx="8" fill="none" stroke="#cf6f68" stroke-width="1.2" stroke-dasharray="6 4"/><text x="64" y="148" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="500" fill="#f0ebe0" dominant-baseline="central">lambda body</text><text x="316" y="148" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="500" fill="#cf6f68" text-anchor="end" dominant-baseline="central">error</text><text x="64" y="168" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#ddd8cc" dominant-baseline="central">int y = 2</text><rect x="48" y="198" width="284" height="52" rx="8" fill="#111113" stroke="#b8964a" stroke-width="1.2"/><text x="64" y="220" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="500" fill="#f0ebe0" dominant-baseline="central">anonymous class</text><text x="316" y="220" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="500" fill="#b8964a" text-anchor="end" dominant-baseline="central">allowed</text><text x="64" y="238" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#ddd8cc" dominant-baseline="central">int y = 2</text><line x1="32" y1="306" x2="66" y2="306" stroke="#9a9588" stroke-width="2"/><text x="78" y="306" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#9a9588" dominant-baseline="central">Solid wall: a new room</text><line x1="32" y1="328" x2="66" y2="328" stroke="#9a9588" stroke-width="2" stroke-dasharray="6 4"/><text x="78" y="328" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="400" fill="#9a9588" dominant-baseline="central">Dashed: no wall, names pass through</text></svg></figure>

A lambda is only a short piece of code, so Java treats it as part of the code around it: the dashed line is no wall, and the name `y` of `main` is still alive inside it. An anonymous class is a new thing with its own body, so Java gives it its own room, and a name can be reused inside it. The field `x` sits in the outer room, which is why a lambda parameter named `x` is fine.

> **Draw it yourself:** close the page and draw the three boxes from memory: a solid method, a dashed lambda inside it, a solid anonymous class inside it. Write `y` in each one and mark which `y` is allowed.

> **Test yourself:** draw each case on paper, predict, then check.
> 1. A method with `int a`, and a lambda inside it that declares `int a`.
> 2. A method with `int a`, and an anonymous class inside it that declares `int a`.
> 3. A class with a field `a`, and a lambda parameter named `a`.
>
> Answers: (1) error, as in Listing 5. (2) OK, as in Listing 8. (3) OK, as in Listing 8, where the lambda parameter `x` shadows the field `x`.

## 3. Pattern variables

A **pattern variable** is a variable declared inside a pattern. The most common place is an `instanceof` check:

```java
if (o instanceof String s) { ... }
```

Java tests whether `o` is a `String` and, if so, hands it to you as `s`, already typed, with no cast. The JLS treats a pattern variable as a kind of local variable.

Its scope is special. It is **flow-scoped**: it exists only in the places where the match has definitely succeeded. In the example above, `s` is usable inside the `if` and not in an `else`.

**Rule 1: the same pattern variable name may be reused in separate scopes. A pattern variable may also shadow a field.**

**Listing 9**

```java
// Patterns.java
public class Patterns {
    static String s = "a field";

    static void show(Object a, Object b) {
        if (a instanceof String s) {
            System.out.println("a is " + s);
        }
        if (b instanceof String s) {
            System.out.println("b is " + s);
        }
        System.out.println(s);
    }

    public static void main(String[] args) {
        show("one", "two");
    }
}
```

```text
$ javac Patterns.java
$ java Patterns
a is one
b is two
a field
```

Each `s` lives only inside its own `if`. After the two statements, the simple name `s` means the field again.

**Rule 2: a pattern variable cannot shadow a local variable, a parameter or another pattern variable that is already in scope.**

**Listing 10**

```java
// PatternBad.java
public class PatternBad {
    public static void main(String[] args) {
        Object o = "text";
        String s = "local";
        if (o instanceof String s) {
            System.out.println(s);
        }
    }
}
```

```text
$ javac PatternBad.java
PatternBad.java:5: error: variable s is already defined in method main(String[])
        if (o instanceof String s) {
                                ^
1 error
```

**Rule 3: to shadow a pattern variable, use the shield again: a class or interface nested inside its scope.**

**Listing 11**

```java
// PatternEscape.java
public class PatternEscape {
    public static void main(String[] args) {
        Object o = "outer";
        if (o instanceof String s) {
            Runnable r = new Runnable() {
                public void run() {
                    String s = "inner";
                    System.out.println(s);
                }
            };
            r.run();
            System.out.println(s);
        }
    }
}
```

```text
$ javac PatternEscape.java
$ java PatternEscape
inner
outer
```

## 4. Imports: names at the level of the whole file

Everything so far happened inside a method. Now we zoom out to the top of the file, where `import` lines live.

An ordinary compilation unit has up to three parts, all optional, and **only in this order**:

1. a `package` line (it must come first),
2. the imports,
3. the class and interface declarations.

Wrong order and it will not compile. An empty file compiles too, but produces no `.class` file. Also, every compilation unit automatically gets `import java.lang.*;`, which is why you can write `String` or `Integer` without importing anything.

There are five kinds of import:

- **single-type-import**: `import java.util.Date;` brings in one named type.
- **type-import-on-demand**: `import java.util.*;` brings in every public type of a package.
- **single-static-import**: `import static java.lang.Integer.MAX_VALUE;` brings in the static members with that name.
- **static-import-on-demand**: `import static java.lang.Math.*;` brings in all accessible static members of a class.
- **single-module-import**: `import module java.sql;` brings in every public type of the packages that module exports (Java 25+).

"On demand" means a name is looked up only when your code actually uses it.

### Who wins when two imports offer the same name?

The JLS (§6.4.1) gives three levels:

| Level | Imports |
|---|---|
| Strongest | single-type-import, single-static-import |
| Middle | type-import-on-demand, static-import-on-demand |
| Weakest | single-module-import |

The rules that follow:

- A higher level beats a lower level. A single-type-import beats the on-demand imports, the module imports, and top-level types of the same package declared in other files.
- A single-static-import does the same for statics. It beats a static field with the same name from a static-import-on-demand, and a static method with the same name and signature. A static type it imports follows the single-type-import rules.
- Both on-demand kinds beat a module import when they offer a type of the same name.
- A module import shadows nothing. It always yields.
- **Two imports on the same level with the same name do not have a winner. Using that name is a compile-time error: it is ambiguous.**

**Listing 12: a single import beats an on-demand import**

```java
// ImportA.java
import java.util.Date;
import java.sql.*;

public class ImportA {
    public static void main(String[] args) {
        System.out.println(Date.class.getName());
    }
}
```

```text
$ javac ImportA.java
$ java ImportA
java.util.Date
```

`java.sql.*` also has a `Date`, but the single-type-import wins.

**Listing 13: two on-demand imports, same name, no winner**

```java
// ImportB.java
import java.util.*;
import java.sql.*;

public class ImportB {
    public static void main(String[] args) {
        System.out.println(Date.class.getName());
    }
}
```

```text
$ javac ImportB.java
ImportB.java:6: error: reference to Date is ambiguous
        System.out.println(Date.class.getName());
                           ^
  both class java.sql.Date in java.sql and class java.util.Date in java.util match
1 error
```

The same happens with two static-import-on-demand lines that offer the same name, and with two module imports that offer the same name. So a lower level is not harmless: it only loses to a *higher* level, never to its neighbours.

**Listing 14: an on-demand import beats a module import (Java 25+)**

```java
// ImportC.java
import module java.sql;
import java.util.*;

public class ImportC {
    public static void main(String[] args) {
        System.out.println(Date.class.getName());
    }
}
```

```text
$ javac ImportC.java
$ java ImportC
java.util.Date
```

**Listing 15: a single static import beats a static-import-on-demand**

```java
// ImportF.java
import static java.lang.Integer.MAX_VALUE;
import static java.lang.Long.*;

public class ImportF {
    public static void main(String[] args) {
        System.out.println(MAX_VALUE);
    }
}
```

```text
$ javac ImportF.java
$ java ImportF
2147483647
```

Both `Integer` and `Long` have a `MAX_VALUE`. The single import picks `Integer`'s. Remove it and use both `*` imports, and the same name becomes ambiguous.

### Two special cases

**The `java.lang` rule.** `java.lang.*` behaves like an implicit type-import-on-demand. So a single-type-import beats a `java.lang` type of the same name. A type that arrives through a module import always loses to the `java.lang` type of the same name. And another on-demand import offering that name makes it ambiguous.

**A class declared in your own file.** A class declared in the same file beats a type-import-on-demand.

**Listing 16**

```java
// ImportD.java
import java.util.*;

class List {
    public String toString() { return "my own List"; }
}

public class ImportD {
    public static void main(String[] args) {
        System.out.println(new List());
    }
}
```

```text
$ javac ImportD.java
$ java ImportD
my own List
```

But if you *import a single type* with the same name as a class you declare in that file, it is not shadowing. It is an error:

**Listing 17**

```java
// ImportE.java
import java.util.List;

class List {
}

public class ImportE {
    public static void main(String[] args) {
    }
}
```

```text
$ javac ImportE.java
ImportE.java:1: error: List is already defined in this compilation unit
import java.util.List;
^
1 error
```

Last, one fact from the JLS: a `package` declaration never shadows anything.

## Summary

The JLS rules for shadowing (§6.4.1) fit in one table:

| If you declare... | ...it shadows, inside its scope |
|---|---|
| a type named `n` (class or interface) | other types named `n` that are in scope |
| a field or formal parameter named `n` | other variables named `n` that are in scope |
| a local variable or exception parameter named `n` | (a) fields named `n`, and (b) variables named `n` declared *outside the innermost class* it sits in |
| a method named `n` | methods named `n` in an enclosing scope |
| a `package` | nothing |

### Why the shield works: parts (a) and (b)

Look again at the third row. Part **(a)** is the field case: in Listing 4, the local `count` shadows the field `count`. Part **(b)** is the shield. The *innermost class* is the nearest class body that wraps the new declaration. In Listing 8, the inner `y` sits inside an anonymous class, and the old `y` belongs to `main`, which is outside that class, so part (b) lets the inner one shadow it.

A lambda is not a class. A new variable inside a lambda body has the same innermost class as `main`, so the old variable is not outside it, and the error from Section 2 applies.

Once something is shadowed, its simple name is gone in that region. A shadowed **field** can still be reached with a qualified name (`ClassName.x` or `this.x`). A shadowed **local variable** cannot be reached at all, which is why Java refuses to let you create that situation.

## One last thing

Look back at what we covered. Two loops may share `i` because their scopes never meet. A local variable may reuse a field's name because forbidding it would break subclasses whenever a superclass grows. A lambda may not reuse an outer name because its designers chose to treat it as part of the code around it. An explicit import beats a bulk import because the language needs one clear winner for every name. None of these rules is a whim. Each one is an answer to a real problem, and the specification usually tells you which one.

That is what reading the JLS line by line teaches: the compiler's "no" is less a wall than a conversation with the people who designed the language. Keep asking why, and stay curious.

That ends our study of shadowing. Until the next treatise.

## Verification

- Specification: The Java Language Specification, SE 25
- Compiler: javac 25.0.3
- Runtime: openjdk version "25.0.3" 2026-04-21

Each example in this article was compiled and executed on this environment (javac 25.0.3 / java 25.0.3 on Ubuntu in proot-distro, inside Termux). Part 1 cited JLS SE 27; the rules it describes are in §6.4 of SE 25 as well.

## Sources

The Java Language Specification, SE 25: [§6.3](https://docs.oracle.com/javase/specs/jls/se25/html/jls-6.html#jls-6.3), [§6.4](https://docs.oracle.com/javase/specs/jls/se25/html/jls-6.html#jls-6.4), [§6.4.1](https://docs.oracle.com/javase/specs/jls/se25/html/jls-6.html#jls-6.4.1), [§7.3](https://docs.oracle.com/javase/specs/jls/se25/html/jls-7.html#jls-7.3), [§7.5](https://docs.oracle.com/javase/specs/jls/se25/html/jls-7.html#jls-7.5), [§7.6](https://docs.oracle.com/javase/specs/jls/se25/html/jls-7.html#jls-7.6). https://docs.oracle.com/javase/specs/jls/se25/html/jls-6.html
